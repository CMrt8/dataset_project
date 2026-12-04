import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { useRuntime } from '../runtime'
import { PALETTE as P, darkness, hellness, smooth, triColor, triNum } from '../world'
import { makeCanvasTexture } from '../textures/painters'
import { makeSpecies, plantedSpecies } from './trees'

export const LOOP = 490
const ms = (kmh: number) => kmh / 3.6

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 48271) % 2147483647
    return s / 2147483647
  }
}

/**
 * Ce qui bouge dans l'air, partagé par le sol et les arbres « cartes » : l'heure (vent dans les feuilles)
 * et de grandes ombres de nuages qui glissent sur la plaine. Le ciel photo, lui, est à l'infini et ne
 * bouge pas : c'est ce qui se passe devant lui qui donne le mouvement.
 */
const AIR = {
  time: { value: 0 },
  cloudMap: { value: null as THREE.Texture | null },
  cloudOffset: { value: new THREE.Vector2() },
  cloudStrength: { value: 0 },
}
/** Une tuile d'ombres couvre 340 m. */
const CLOUD_SCALE = (1 / 340).toFixed(6)
/** Vent : les ombres dérivent vers la droite à 5 m/s, en plus du défilement dû à la voiture. */
const WIND = 5
const CLOUD_GLSL = `smoothstep(0.32, 0.7, texture2D(uCloudMap, CLOUD_UV).r)`

/** Taches douces qui se raccordent d'un bord à l'autre : la forme des ombres de nuages. */
function makeCloudShadows(): THREE.CanvasTexture {
  const N = 256
  const { ctx, texture } = makeCanvasTexture(N, N)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, N, N)
  ctx.globalCompositeOperation = 'lighter'
  const r = rng(61)
  for (let i = 0; i < 26; i++) {
    const x = r() * N
    const y = r() * N
    const rad = 22 + r() * 46
    const peak = 0.25 + r() * 0.45
    for (const ox of [-N, 0, N])
      for (const oy of [-N, 0, N]) {
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
        g.addColorStop(0, `rgba(255,255,255,${peak})`)
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = g
        ctx.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
      }
  }
  texture.colorSpace = THREE.NoColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** Décor complet qui suit le paramètre runtime.world. */
export function World() {
  return (
    <group>
      <Sky />
      <Lights />
      <Ground />
      <Mountains />
      <Clouds />
      <Trees />
      <Birds />
      <Particles
        count={420}
        seed={5}
        colors={['#ffeb3b', '#ff80ab', '#ffffff', '#ce93d8', '#ffb74d']}
        size={0.28}
        box={[-30, 30, 0.08, 0.25, -160, 12]}
        avoidRoad
        opacity={(w) => 1 - smooth(0.08, 0.32, w)}
      />
      <Particles
        count={140}
        seed={9}
        colors={['#fffbe0']}
        size={0.12}
        box={[-25, 25, 0.5, 6, -80, 12]}
        drift={[0.3, 0.15, 0]}
        additive
        opacity={(w) => 0.8 * (1 - smooth(0.1, 0.3, w))}
      />
      <Particles
        count={220}
        seed={13}
        colors={['#c46a2a', '#a0441c', '#d98a3a']}
        size={0.22}
        box={[-30, 30, 0, 14, -90, 12]}
        drift={[0.8, -1.2, 0]}
        opacity={(w) => smooth(0.25, 0.45, w) * (1 - smooth(0.6, 0.75, w))}
      />
      <Particles
        count={520}
        seed={21}
        colors={['#ffb347', '#ff6a1a', '#ffd27a']}
        size={0.35}
        box={[-45, 45, 0, 30, -160, 12]}
        drift={[0.4, 2.2, 0]}
        additive
        opacity={(w) => hellness(w)}
      />
    </group>
  )
}

/* ---------------------------------------------------------------- */

/**
 * Ciel photographique (Poly Haven, CC0) : deux panoramas recadrés sur leur moitié haute.
 *   flower_road.jpg   — Greg Zaal, https://polyhaven.com/a/flower_road   (plein jour)
 *   evening_field.jpg — Sergej Majboroda, https://polyhaven.com/a/evening_field (crépuscule)
 * Le panorama équirectangulaire 4096 × 2048 est coupé à la ligne 1064 (horizon à 1024, donc 2° sous l'horizon) :
 * 4096 × 1064 en JPEG, 119 ko et 144 ko ; variante 2048 × 532 (61 et 65 ko) pour les petits écrans.
 * En enfer, la photo du soir est virée au rouge sous un soleil procédural.
 * Le même ciel sert d'environnement (reflets, lumière ambiante), recalculé quand w change.
 */
const SKY_ROWS = 2048 / 1064
/** Décalage horizontal de chaque photo, pour aligner son soleil sur la lumière directionnelle (voir sunX, sunY). */
const YAW_DAY = 0.31
const YAW_DUSK = 0.3
/**
 * Mémoire graphique : 4096 × 1064 avec mipmaps ≈ 23 Mo par photo. Sous 1200 pixels physiques de large
 * (téléphones), la version 2048 suffit et divise ce coût par 4.
 */
const SKY_SUFFIX = typeof window !== 'undefined' && window.innerWidth * Math.min(window.devicePixelRatio || 1, 1.5) < 1200 ? '_2k' : ''

function Sky() {
  const rt = useRuntime()
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const [dayMap, duskMap] = useTexture([`/cockpit/sky/flower_road${SKY_SUFFIX}.jpg`, `/cockpit/sky/evening_field${SKY_SUFFIX}.jpg`], (ts) => {
    for (const t of ts as THREE.Texture[]) {
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = THREE.RepeatWrapping
      t.anisotropy = 4
    }
  })
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          dayMap: { value: dayMap },
          duskMap: { value: duskMap },
          dusk: { value: 0 },
          hell: { value: 0 },
          gain: { value: 1 },
          top: { value: new THREE.Color() },
          horizon: { value: new THREE.Color() },
          sunColor: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3(0.3, 0.4, -1).normalize() },
          sunSize: { value: 0.004 },
          sunGlow: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D dayMap; uniform sampler2D duskMap;
          uniform float dusk; uniform float hell; uniform float gain;
          uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir;
          uniform float sunSize; uniform float sunGlow;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = d.y;
            // Convention équirectangulaire de three.js ; v recadré sur la moitié haute de la photo.
            // Deux paramétrages de u, coupés à des endroits opposés : on garde celui dont la dérivée est
            // continue, sinon les mipmaps dessinent une ligne à la couture u = 0 | 1 (méthode de Tarini).
            float u1 = atan(d.z, d.x) * 0.15915494 + 0.5;
            float u2 = fract(u1 + 0.5) - 0.5;
            float u = fwidth(u1) <= fwidth(u2) + 1e-5 ? u1 : u2;
            float fromTop = 0.5 - asin(clamp(h, -1.0, 1.0)) * 0.31830989;
            float v = clamp(1.0 - fromTop * ${SKY_ROWS.toFixed(6)}, 0.001, 0.999);
            vec3 day = texture2D(dayMap, vec2(u + ${YAW_DAY.toFixed(3)}, v)).rgb;
            vec3 eve = texture2D(duskMap, vec2(u + ${YAW_DUSK.toFixed(3)}, v)).rgb;
            vec3 photo = mix(day, eve, dusk) * gain;

            // Enfer : photo du soir virée au rouge + dégradé et soleil procéduraux.
            float lum = dot(eve, vec3(0.3, 0.59, 0.11));
            vec3 proc = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.32, h), 0.7)) : horizon;
            float s = max(dot(d, normalize(sunDir)), 0.0);
            proc += sunColor * (smoothstep(1.0 - sunSize, 1.0 - sunSize * 0.5, s) * 3.0
                 + pow(s, 90.0) * sunGlow * 0.7 + pow(s, 7.0) * sunGlow * 0.18);
            vec3 inferno = proc * (0.55 + 0.9 * lum) + vec3(lum * 0.5, lum * 0.08, 0.0);

            gl_FragColor = vec4(mix(photo, inferno, hell), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [dayMap, duskMap],
  )

  // Environnement (reflets et lumière ambiante) tiré du ciel lui-même, recalculé quand w bouge.
  const env = useMemo(() => {
    const envScene = new THREE.Scene()
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), material))
    return { envScene, pmrem: new THREE.PMREMGenerator(gl), target: null as THREE.WebGLRenderTarget | null, w: -1, at: 0 }
  }, [gl, material])
  useEffect(
    () => () => {
      env.target?.dispose()
      env.pmrem.dispose()
      if (scene.environment === env.target?.texture) scene.environment = null
    },
    [env, scene],
  )

  useFrame((state) => {
    const w = rt.current.world
    const u = material.uniforms
    u.dusk.value = smooth(0.18, 0.5, w)
    u.hell.value = smooth(0.55, 0.9, w)
    u.gain.value = 1.25
    triColor(u.top.value, P.skyTop, w)
    triColor(u.horizon.value, P.skyHorizon, w)
    triColor(u.sunColor.value, P.sunColor, w)
    u.sunDir.value.set(triNum(P.sunX, w), triNum(P.sunY, w), -1).normalize()
    u.sunSize.value = triNum(P.sunSize, w)
    u.sunGlow.value = triNum(P.sunGlow, w)

    if (scene.fog instanceof THREE.Fog) {
      triColor(scene.fog.color, P.fog, w)
      scene.fog.near = triNum(P.fogNear, w)
      scene.fog.far = triNum(P.fogFar, w)
    }
    if (scene.background instanceof THREE.Color) triColor(scene.background, P.fog, w)
    scene.environmentIntensity = triNum(P.envIntensity, w)

    // Au plus 4 fois par seconde, et seulement si w a changé de façon visible.
    const t = state.clock.elapsedTime
    if (Math.abs(w - env.w) > 0.03 && t - env.at > 0.25) {
      const next = env.pmrem.fromScene(env.envScene, 0, 1, 1000)
      env.target?.dispose()
      env.target = next
      env.w = w
      env.at = t
      scene.environment = next.texture
    }
  })

  return (
    <mesh material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[650, 48, 24]} />
    </mesh>
  )
}

function Lights() {
  const rt = useRuntime()
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const fillA = useRef<THREE.SpotLight>(null)
  const fillB = useRef<THREE.SpotLight>(null)
  const target = useMemo(() => {
    const t = new THREE.Object3D()
    t.position.set(0, 0.9, 0)
    return t
  }, [])
  // Le soleil vise l'habitacle : son ombre (toit, montants, volant) ne couvre que la cabine, 4,4 m de côté.
  const cabin = useMemo(() => {
    const t = new THREE.Object3D()
    t.position.set(0, 1, -0.6)
    return t
  }, [])
  const sunDir = useMemo(() => new THREE.Vector3(), [])
  // L'habitacle est immobile par rapport au soleil : la carte d'ombre n'est redessinée que si le soleil bouge.
  const shadowW = useRef(-1)

  useFrame(() => {
    const w = rt.current.world
    const d = darkness(w)
    if (sun.current) {
      triColor(sun.current.color, P.sunLight, w)
      sun.current.intensity = triNum(P.sunIntensity, w)
      sunDir.set(triNum(P.sunX, w) * 60, Math.max(4, triNum(P.sunY, w) * 60 + 10), -60).normalize()
      sun.current.position.copy(cabin.position).addScaledVector(sunDir, 30)
      sun.current.shadow.autoUpdate = false
      if (Math.abs(w - shadowW.current) > 0.004) {
        sun.current.shadow.needsUpdate = true
        shadowW.current = w
      }
    }
    if (hemi.current) {
      triColor(hemi.current.color, P.hemiSky, w)
      triColor(hemi.current.groundColor, P.hemiGround, w)
      hemi.current.intensity = triNum(P.hemiIntensity, w)
    }
    // Lueur froide d'habitacle : utile de nuit, discrète en plein jour.
    if (fillA.current) fillA.current.intensity = 38 * (0.25 + 0.75 * d)
    if (fillB.current) fillB.current.intensity = 6 * (0.25 + 0.75 * d)
  })

  return (
    <group>
      <primitive object={target} />
      <primitive object={cabin} />
      <directionalLight
        ref={sun}
        target={cabin}
        position={[20, 30, -60]}
        intensity={2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-2.2}
        shadow-camera-right={2.2}
        shadow-camera-top={2.2}
        shadow-camera-bottom={-2.2}
        shadow-camera-near={10}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <hemisphereLight ref={hemi} args={['#b4dcff', '#4d8a3a', 1]} />
      <spotLight ref={fillA} position={[0.8, 5, -7]} target={target} angle={0.38} penumbra={0.8} distance={14} decay={1.2} intensity={0} color="#9fb4d8" />
      <spotLight ref={fillB} position={[-2, 2.5, 3]} target={target} angle={0.6} penumbra={0.9} distance={8} decay={1.5} intensity={0} color="#6b7fa8" />
    </group>
  )
}

/* ---------------------------------------------------------------- */

function makeCracks() {
  const { ctx, texture } = makeCanvasTexture(512, 512)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 512, 512)
  const r = rng(29)
  ctx.lineCap = 'round'
  for (let k = 0; k < 18; k++) {
    let x = r() * 512
    let y = r() * 512
    ctx.strokeStyle = k % 3 === 0 ? '#ffd27a' : '#ff6a1a'
    ctx.lineWidth = 1.5 + r() * 3
    ctx.shadowColor = '#ff5a14'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let s = 0; s < 9; s++) {
      x += (r() - 0.5) * 70
      y += (r() - 0.5) * 70
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

const GROUND_LEN = 700
/** Une tuile de texture couvre 6 m : assez fin vu depuis le siège, sans répétition visible grâce au brouillard. */
const GROUND_TILE = 6

/** Sol PBR : « aerial_grass_rock » (Rob Tuytel, Poly Haven, CC0), 512 px, teinté selon w ; fissures de lave en enfer. */
function Ground() {
  const rt = useRuntime()
  const maps = useTexture({
    map: '/cockpit/textures/aerial_grass_rock_diff.jpg',
    normalMap: '/cockpit/textures/aerial_grass_rock_nor.jpg',
    roughnessMap: '/cockpit/textures/aerial_grass_rock_rough.jpg',
  })
  const { mat, cracks, tiled } = useMemo(() => {
    const tiled = [maps.map, maps.normalMap, maps.roughnessMap]
    for (const t of tiled) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(600 / GROUND_TILE, GROUND_LEN / GROUND_TILE)
      t.anisotropy = 8
    }
    maps.map.colorSpace = THREE.SRGBColorSpace
    const cracks = makeCracks()
    cracks.repeat.set(16, 18)
    const mat = new THREE.MeshStandardMaterial({
      ...maps,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 1,
      metalness: 0,
      emissive: new THREE.Color('#ff5a14'),
      emissiveMap: cracks,
      emissiveIntensity: 0,
    })
    // Ombres de nuages : la teinte du sol s'assombrit là où passe une tache de la carte partagée.
    AIR.cloudMap.value ??= makeCloudShadows()
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCloudMap = AIR.cloudMap
      shader.uniforms.uCloudOffset = AIR.cloudOffset
      shader.uniforms.uCloudStrength = AIR.cloudStrength
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uCloudOffset;\nvarying vec2 vCloudUv;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCloudUv = (modelMatrix * vec4(position, 1.0)).xz * ${CLOUD_SCALE} + uCloudOffset;`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uCloudMap;\nuniform float uCloudStrength;\nvarying vec2 vCloudUv;')
        .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= 1.0 - uCloudStrength * ${CLOUD_GLSL.replace('CLOUD_UV', 'vCloudUv')};`)
    }
    return { mat, cracks, tiled }
  }, [maps])

  useFrame((_, delta) => {
    const w = rt.current.world
    triColor(mat.color, P.groundTint, w)
    mat.emissiveIntensity = hellness(w) * 2.4
    const dz = ms(rt.current.speed) * delta
    // L'air : le vent tourne même à l'arrêt ; les ombres suivent le sol (donc la voiture) et dérivent.
    AIR.time.value += delta
    AIR.cloudOffset.value.x -= WIND * delta * Number(CLOUD_SCALE)
    AIR.cloudOffset.value.y -= dz * Number(CLOUD_SCALE)
    // Franches de jour, plus douces au crépuscule, absentes en enfer (ciel bouché).
    AIR.cloudStrength.value = 0.4 * (1 - smooth(0.3, 0.62, w))
    const dy = dz / GROUND_TILE
    for (const t of tiled) t.offset.y += dy
    cracks.offset.y += (dz * cracks.repeat.y) / GROUND_LEN
  })

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, -250]} material={mat}>
      <planeGeometry args={[600, GROUND_LEN]} />
    </mesh>
  )
}

/* ---------------------------------------------------------------- */

function makeLavaStreaks() {
  const { ctx, texture } = makeCanvasTexture(256, 256)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 256, 256)
  const r = rng(41)
  // v = 1 en haut du cône : on dessine des coulées depuis le haut de la texture.
  for (let k = 0; k < 7; k++) {
    let x = r() * 256
    let y = 0
    ctx.strokeStyle = k % 2 ? '#ffb347' : '#ff5a14'
    ctx.lineWidth = 3 + r() * 6
    ctx.beginPath()
    ctx.moveTo(x, y)
    const len = 90 + r() * 120
    while (y < len) {
      y += 12
      x += (r() - 0.5) * 18
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const g = ctx.createLinearGradient(0, 0, 0, 40)
  g.addColorStop(0, '#fff1a8')
  g.addColorStop(1, 'rgba(255,90,20,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 40)
  texture.flipY = true
  return texture
}

function Mountains() {
  const rt = useRuntime()
  const crater = useRef<THREE.PointLight>(null)
  const { mountainMat, volcanoMat, ranges } = useMemo(() => {
    const mountainMat = new THREE.MeshStandardMaterial({ color: '#5f8f6a', roughness: 1, flatShading: true })
    const volcanoMat = new THREE.MeshStandardMaterial({
      color: '#4f8a52',
      roughness: 1,
      flatShading: true,
      emissive: new THREE.Color('#ff6a1a'),
      emissiveMap: makeLavaStreaks(),
      emissiveIntensity: 0,
    })
    const r = rng(7)
    const ranges = Array.from({ length: 14 }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1
      return {
        x: side * (90 + r() * 260),
        z: -260 - r() * 160,
        h: 40 + r() * 70,
        rad: 60 + r() * 70,
      }
    })
    return { mountainMat, volcanoMat, ranges }
  }, [])

  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    const w = rt.current.world
    triColor(mountainMat.color, P.mountain, w)
    triColor(volcanoMat.color, P.volcano, w)
    const h = hellness(w)
    // Le panorama photo a ses propres montagnes : les reliefs 3D ne surgissent qu'en enfer.
    const rise = smooth(0.5, 0.8, w)
    if (group.current) {
      group.current.visible = rise > 0.001
      group.current.scale.y = Math.max(0.001, rise)
    }
    volcanoMat.emissiveIntensity = h * 3.2
    if (crater.current) crater.current.intensity = h * (60000 + Math.sin(performance.now() / 260) * 12000)
  })

  return (
    <group ref={group}>
      {ranges.map((m, i) => (
        <mesh key={i} position={[m.x, m.h / 2 - 1, m.z]} material={mountainMat}>
          <coneGeometry args={[m.rad, m.h, 7]} />
        </mesh>
      ))}
      {/* Montagne centrale : verte au paradis, volcan en éruption en enfer */}
      <mesh position={[55, 58, -330]} material={volcanoMat}>
        <cylinderGeometry args={[10, 95, 120, 18, 1, true]} />
      </mesh>
      <pointLight ref={crater} position={[55, 125, -330]} color="#ff5a14" intensity={0} distance={600} decay={2} />
    </group>
  )
}

function Clouds() {
  const rt = useRuntime()
  const group = useRef<THREE.Group>(null)
  const { mat, puffs } = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false, depthWrite: false })
    const r = rng(3)
    const puffs: { x: number; y: number; z: number; s: number }[] = []
    for (let c = 0; c < 9; c++) {
      const cx = -260 + c * 65 + r() * 30
      const cy = 70 + r() * 40
      const cz = -330 - r() * 120
      for (let k = 0; k < 5; k++) puffs.push({ x: cx + (k - 2) * 14 + r() * 6, y: cy + r() * 8, z: cz + r() * 10, s: 10 + r() * 10 })
    }
    return { mat, puffs }
  }, [])

  useFrame((state, delta) => {
    const w = rt.current.world
    triColor(mat.color, P.cloud, w)
    // Nuages 3D (fumées) seulement en enfer : le ciel photo a déjà les siens.
    mat.opacity = 0.92 * smooth(0.6, 0.85, w)
    if (group.current) {
      group.current.visible = mat.opacity > 0.01
      group.current.position.x += delta * (1.5 + 4 * w)
      if (group.current.position.x > 120) group.current.position.x = -120
      group.current.position.y = Math.sin(state.clock.elapsedTime * 0.05) * 2
    }
  })

  return (
    <group ref={group}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} scale={[p.s * 1.4, p.s * 0.6, p.s]} material={mat} renderOrder={-0.5}>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------------------------------------------------------------- */

const TREE_COUNT = 90
/** Bosquets (5 à 12 arbres) et haies (14 arbres) plantés au loin : ≈ 300 arbres de 8 triangles. */
const GROVES = 26
const HEDGES = 6

/**
 * Teinte des arbres « cartes ». L'image est déjà éclairée : on la retient de jour, où soleil et ciel
 * s'additionnent, et on la relâche au crépuscule, où le soleil rasant éclaire peu des normales verticales.
 * Neutre de jour, chaude au crépuscule, calcinée en enfer.
 */
const CARD_TINT = ['#dee1d8', '#c9a688', '#5a2a1c'] as const

/**
 * Retouches du matériau des arbres « cartes » :
 * - un plan vu par la tranche montrerait l'arbre écrasé en une colonne étroite ; il s'efface en pointillé
 *   à mesure qu'il se présente de côté (l'autre plan, perpendiculaire, est alors de face) ;
 * - `leaf` (1 → 0) dissout l'image par grains de ≈ 5 cm, sur une grille tournée pour ne pas dessiner de carrés ;
 * - le vent : l'image ondule de quelques centimètres, de plus en plus vers la cime, le pied reste fixe ;
 * - l'arbre s'assombrit quand une ombre de nuage passe sur son pied (même carte que le sol).
 */
function cardShader(mat: THREE.Material, leaf: { value: number } | null) {
  mat.onBeforeCompile = (shader) => {
    if (leaf) shader.uniforms.uLeaf = leaf
    shader.uniforms.uTime = AIR.time
    shader.uniforms.uCloudMap = AIR.cloudMap
    shader.uniforms.uCloudOffset = AIR.cloudOffset
    shader.uniforms.uCloudStrength = AIR.cloudStrength
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 facing;
        uniform sampler2D uCloudMap; uniform vec2 uCloudOffset; uniform float uCloudStrength;
        varying float vFacing; varying float vPhase; varying float vShade;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          mat4 cardM = modelMatrix * instanceMatrix;
        #else
          mat4 cardM = modelMatrix;
        #endif
        vFacing = abs(dot(normalize((mat3(cardM) * facing).xz), normalize(cameraPosition.xz - cardM[3].xz)));
        vPhase = cardM[3].x * 0.61;
        vShade = 1.0 - uCloudStrength * ${CLOUD_GLSL.replace('CLOUD_UV', `cardM[3].xz * ${CLOUD_SCALE} + uCloudOffset`)};`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vFacing; varying float vPhase; varying float vShade;
        uniform float uTime;
        ${leaf ? 'uniform float uLeaf;' : ''}
        float cardHash(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }`,
      )
      .replace(
        '#include <map_fragment>',
        `// Hauteur dans la vignette (0 au pied, 1 à la cime) et vignette courante de l'image 2 × 2.
        float cardH = fract(vMapUv.y * 2.0);
        float cardCell = floor(vMapUv.x * 2.0) * 0.5;
        float sway = (sin(uTime * 1.3 + vPhase + cardH * 4.0) + 0.5 * sin(uTime * 2.9 + vPhase * 1.7 + cardH * 9.0)) * 0.0045 * cardH * cardH;
        vec2 cardUv = vec2(clamp(vMapUv.x + sway, cardCell + 0.002, cardCell + 0.498), vMapUv.y);
        diffuseColor *= texture2D(map, cardUv);
        diffuseColor.rgb *= vShade;`,
      )
      .replace(
        '#include <alphatest_fragment>',
        `if (cardHash(vMapUv * 900.0) > smoothstep(0.28, 0.55, vFacing)) discard;
        ${leaf ? 'if (cardHash(mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 340.0 + 7.0) > uLeaf) discard;' : ''}
        #include <alphatest_fragment>`,
      )
  }
  // Deux programmes distincts (avec et sans dissolution) : la clé de cache doit les séparer.
  mat.customProgramCacheKey = () => (leaf ? 'carte-feuillue' : 'carte-nue')
}

/** Arbres du bord de route : une paire bois + feuillage instanciée par essence (voir trees.ts). */
function Trees() {
  const rt = useRuntime()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const { species, foliageMat, trunkMat, cardMats, items } = useMemo(() => {
    const species = plantedSpecies(makeSpecies())
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#3b8f3a', roughness: 0.9, vertexColors: true })
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 1 })
    // Arbres « cartes » : une image par essence, découpée par sa transparence.
    const cardMats = species.map((sp) => {
      if (!sp.card) return null
      const map = new THREE.TextureLoader().load(sp.card)
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      // Matériau diffus seulement : avec des normales vers le haut, un matériau PBR vu de côté (incidence
      // rasante) reflète le ciel comme un miroir et lave l'image en gris.
      const bare = new THREE.MeshLambertMaterial({ map, alphaTest: 0.45 })
      // L'arbre feuillu passe devant son double en bois nu, posé sur les mêmes plans.
      const full = bare.clone()
      full.polygonOffset = true
      full.polygonOffsetFactor = -2
      full.polygonOffsetUnits = -2
      // Une image ne peut pas rétrécir comme une touffe : elle se dissout par grains de la taille d'une
      // feuille et laisse voir le bois nu derrière.
      const leaf = { value: 1 }
      cardShader(bare, null)
      cardShader(full, leaf)
      return { bare, full, leaf }
    })
    const r = rng(23)
    const items = Array.from({ length: TREE_COUNT }, (_, i) => ({
      x: (i % 2 === 0 ? -1 : 1) * (7.5 + r() * 38),
      z: -r() * LOOP,
      s: 0.75 + r() * 0.7,
      rot: r() * Math.PI * 2,
      kind: Math.floor(r() * species.length) % species.length,
    }))
    // Plans intermédiaires : bosquets et haies d'arbres scannés entre 50 et 250 m de la route. Ils défilent
    // à la vitesse de la voiture, donc de plus en plus lentement à l'écran avec la distance : c'est ce
    // glissement des plans les uns devant les autres qui donne la profondeur devant le ciel photo.
    const scan = species.findIndex((sp) => sp.card)
    if (scan >= 0) {
      const g = rng(41)
      for (let c = 0; c < GROVES; c++) {
        const cx = (c % 2 === 0 ? -1 : 1) * (55 + g() * 190)
        const cz = -g() * LOOP
        const spread = 9 + g() * 15
        const n = 5 + Math.floor(g() * 8)
        for (let k = 0; k < n; k++)
          items.push({ x: cx + (g() - 0.5) * 3.2 * spread, z: cz + (g() - 0.5) * 2 * spread, s: 0.9 + g() * 0.9, rot: g() * Math.PI * 2, kind: scan })
      }
      for (let h = 0; h < HEDGES; h++) {
        const x0 = (h % 2 === 0 ? -1 : 1) * (60 + g() * 150)
        const z0 = -g() * LOOP
        const angle = (g() - 0.5) * 1.2
        for (let k = 0; k < 14; k++)
          items.push({
            x: x0 + Math.sin(angle) * k * 6.5 + (g() - 0.5) * 2,
            z: z0 - Math.cos(angle) * k * 6.5 + (g() - 0.5) * 2,
            s: 0.45 + g() * 0.3,
            rot: g() * Math.PI * 2,
            kind: scan,
          })
      }
      for (const it of items) if (it.z <= 20 - LOOP) it.z += LOOP
    }
    return { species, foliageMat, trunkMat, cardMats, items }
  }, [])
  const counts = useMemo(() => species.map((_, k) => items.filter((it) => it.kind === k).length), [species, items])
  const foliage = useRef<(THREE.InstancedMesh | null)[]>([])
  const wood = useRef<(THREE.InstancedMesh | null)[]>([])
  const slot = useMemo(() => species.map(() => 0), [species])

  useFrame((_, delta) => {
    const w = rt.current.world
    triColor(foliageMat.color, P.foliage, w)
    triColor(trunkMat.color, P.trunk, w)
    // Le feuillage se clairsème sur place au crépuscule et disparaît en enfer : il reste le bois nu.
    const leaf = Math.max(0.0001, 1 - smooth(0.32, 0.66, w))
    for (const c of cardMats) {
      if (!c) continue
      triColor(c.bare.color, CARD_TINT, w)
      c.full.color.copy(c.bare.color)
      c.leaf.value = leaf
    }
    const dz = ms(rt.current.speed) * delta
    slot.fill(0)
    for (const it of items) {
      it.z += dz
      if (it.z > 20) it.z -= LOOP
      const f = foliage.current[it.kind]
      const t = wood.current[it.kind]
      if (!f || !t) continue
      const i = slot[it.kind]++
      // Un arbre qui revient au fond de la boucle sort de terre sur 60 m, dans la brume : pas d'apparition sèche.
      const s = it.s * Math.max(0.0001, smooth(0, 60, it.z + LOOP - 20))
      dummy.position.set(it.x, 0, it.z)
      dummy.rotation.set(0, it.rot, 0)
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      t.setMatrixAt(i, dummy.matrix)
      dummy.position.y = species[it.kind].cy * s
      dummy.scale.setScalar(species[it.kind].card ? s : s * leaf)
      dummy.updateMatrix()
      f.setMatrixAt(i, dummy.matrix)
    }
    for (let k = 0; k < species.length; k++) {
      const f = foliage.current[k]
      const t = wood.current[k]
      if (f) f.instanceMatrix.needsUpdate = true
      if (t) t.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {species.map((sp, k) => (
        <group key={sp.id}>
          <instancedMesh ref={(m) => void (foliage.current[k] = m)} args={[sp.foliage, cardMats[k]?.full ?? foliageMat, counts[k]]} frustumCulled={false} />
          <instancedMesh ref={(m) => void (wood.current[k] = m)} args={[sp.wood, cardMats[k]?.bare ?? trunkMat, counts[k]]} frustumCulled={false} />
        </group>
      ))}
    </group>
  )
}


/* ---------------------------------------------------------------- */

const BIRD_COUNT = 9

/**
 * Un vol d'oiseaux qui traverse le ciel en biais, toutes les 35 secondes environ. Deux triangles par
 * oiseau ; le battement d'ailes est fait dans le shader. Ils disparaissent quand le paysage vire à l'enfer.
 */
function Birds() {
  const rt = useRuntime()
  const group = useRef<THREE.Group>(null)
  const { geometry, material, mesh } = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    // Aile gauche, aile droite : la pointe est en arrière du corps.
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, -0.14, 0, 0, 0.16, -0.78, 0, 0.1, 0, 0, 0.16, 0, 0, -0.14, 0.78, 0, 0.1], 3),
    )
    const material = new THREE.MeshBasicMaterial({ color: '#15171c', side: THREE.DoubleSide, transparent: true })
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = AIR.time
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float flap = sin(uTime * 8.5 + instanceMatrix[3].x * 2.3 + instanceMatrix[3].z);
          transformed.y += abs(position.x) * (0.25 + 0.75 * flap) * 0.62;`,
        )
    }
    const mesh = new THREE.InstancedMesh(geometry, material, BIRD_COUNT)
    mesh.frustumCulled = false
    const r = rng(77)
    const o = new THREE.Object3D()
    for (let i = 0; i < BIRD_COUNT; i++) {
      // Formation lâche en V, pointe en avant (−z).
      const row = Math.ceil(i / 2)
      o.position.set((i % 2 === 0 ? -1 : 1) * row * 2.6 + (r() - 0.5), (r() - 0.5) * 1.6, row * 2.2 + (r() - 0.5))
      o.scale.setScalar(0.85 + r() * 0.4)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    }
    return { geometry, material, mesh }
  }, [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  const flight = useRef({ t: 0, side: 1 })

  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    const f = flight.current
    f.t += delta
    const show = 1 - smooth(0.45, 0.7, rt.current.world)
    material.opacity = show
    g.visible = show > 0.01
    // Le vol traverse le champ de vision en une quarantaine de secondes, en se rapprochant un peu.
    const vx = 11 * f.side
    g.position.x += vx * delta
    g.position.z += 2.5 * delta
    g.position.y = 21 + Math.sin(f.t * 0.4) * 2
    g.rotation.y = Math.atan2(-vx, 8)
    if (Math.abs(g.position.x) > 215) {
      f.t = 0
      f.side = -f.side
      g.position.set(-210 * f.side, 21, -175)
    }
  })

  return (
    <group ref={group} position={[-210, 21, -175]} scale={1.7}>
      <primitive object={mesh} />
    </group>
  )
}

let dotTexture: THREE.CanvasTexture | null = null
function getDotTexture() {
  if (dotTexture) return dotTexture
  const { ctx, texture } = makeCanvasTexture(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.9)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  dotTexture = texture
  return texture
}

interface ParticlesProps {
  count: number
  seed: number
  colors: string[]
  size: number
  /** [xMin, xMax, yMin, yMax, zMin, zMax] */
  box: [number, number, number, number, number, number]
  drift?: [number, number, number]
  additive?: boolean
  avoidRoad?: boolean
  opacity: (w: number) => number
}

/** Nuage de particules défilant avec la voiture (fleurs, pollen, feuilles, braises). */
function Particles({ count, seed, colors, size, box, drift = [0, 0, 0], additive, avoidRoad, opacity }: ParticlesProps) {
  const rt = useRuntime()
  const points = useRef<THREE.Points>(null)
  const [x0, x1, y0, y1, z0, z1] = box
  const { geometry, material } = useMemo(() => {
    const r = rng(seed)
    const pos = new Float32Array(count * 3)
    const cols = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      let x = x0 + r() * (x1 - x0)
      // Hors chaussée, réparties sur tout l'accotement (pas entassées au bord de la route).
      if (avoidRoad && Math.abs(x) < 4.6) x = Math.sign(x || 1) * (4.6 + r() * (x1 - 4.6))
      pos[i * 3] = x
      pos[i * 3 + 1] = y0 + r() * (y1 - y0)
      pos[i * 3 + 2] = z0 + r() * (z1 - z0)
      c.set(colors[i % colors.length])
      cols[i * 3] = c.r
      cols[i * 3 + 1] = c.g
      cols[i * 3 + 2] = c.b
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3))
    const material = new THREE.PointsMaterial({
      size,
      map: getDotTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: true,
      opacity: 0,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: !additive,
    })
    return { geometry, material }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((state, delta) => {
    const o = opacity(rt.current.world)
    material.opacity = o
    const p = points.current
    if (!p) return
    p.visible = o > 0.01
    if (!p.visible) return
    const d = Math.min(delta, 0.05)
    const dz = ms(rt.current.speed) * d
    const arr = geometry.attributes.position.array as Float32Array
    const t = state.clock.elapsedTime
    for (let i = 0; i < count; i++) {
      const k = i * 3
      arr[k] += (drift[0] + Math.sin(t * 0.7 + i) * Math.abs(drift[0])) * d
      arr[k + 1] += drift[1] * d
      arr[k + 2] += dz + drift[2] * d
      if (arr[k + 2] > z1) arr[k + 2] -= z1 - z0
      if (arr[k + 1] > y1) arr[k + 1] = y0
      if (arr[k + 1] < y0) arr[k + 1] = y1
      if (arr[k] > x1) arr[k] = x0
    }
    geometry.attributes.position.needsUpdate = true
  })

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />
}
