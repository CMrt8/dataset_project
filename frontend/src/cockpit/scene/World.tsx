import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { useRuntime } from '../runtime'
import { PALETTE as P, darkness, hellness, smooth, triColor, triNum } from '../world'
import { makeCanvasTexture } from '../textures/painters'

export const LOOP = 490
const ms = (kmh: number) => kmh / 3.6

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 48271) % 2147483647
    return s / 2147483647
  }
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
    return { mat, cracks, tiled }
  }, [maps])

  useFrame((_, delta) => {
    const w = rt.current.world
    triColor(mat.color, P.groundTint, w)
    mat.emissiveIntensity = hellness(w) * 2.4
    const dz = ms(rt.current.speed) * delta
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

/**
 * Houppier de feuillu : trois boules bosselées fusionnées (240 triangles), avec un dégradé de teinte
 * du cœur ombré vers les feuilles éclairées. Remplace les cônes, trop « jouet » devant un ciel photo.
 */
function makeFoliage(): THREE.BufferGeometry {
  const r = rng(31)
  const blobs = [
    [0, 4.1, 0, 1.75],
    [0.9, 3.4, 0.35, 1.25],
    [-0.8, 3.55, -0.3, 1.3],
  ].map(([x, y, z, rad]) => {
    const g = new THREE.IcosahedronGeometry(rad, 1)
    const p = g.attributes.position as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      // Bosses déterministes : même déplacement pour les sommets confondus (pas de fissure).
      const n = Math.sin(v.x * 3.1 + v.y * 1.7) * Math.cos(v.z * 2.6 - v.y * 2.2)
      v.multiplyScalar(1 + 0.16 * n)
      p.setXYZ(i, v.x + x, v.y * 0.9 + y, v.z + z)
    }
    g.deleteAttribute('normal')
    g.deleteAttribute('uv')
    return mergeVertices(g) // sommets partagés : normales lissées
  })
  const merged = mergeGeometries(blobs)!
  merged.computeVertexNormals()
  const pos = merged.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - 2.2) / 3.6, 0, 1)
    const k = 0.55 + 0.45 * t + (r() - 0.5) * 0.06
    colors[i * 3] = k
    colors[i * 3 + 1] = k
    colors[i * 3 + 2] = k
  }
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return merged
}

function Trees() {
  const rt = useRuntime()
  const foliage = useRef<THREE.InstancedMesh>(null)
  const trunks = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const { foliageGeo, trunkGeo, foliageMat, trunkMat, items } = useMemo(() => {
    const foliageGeo = makeFoliage()
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.8, 7)
    trunkGeo.translate(0, 0.9, 0)
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#3b8f3a', roughness: 0.85, vertexColors: true })
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 1 })
    const r = rng(23)
    const items = Array.from({ length: TREE_COUNT }, (_, i) => ({
      x: (i % 2 === 0 ? -1 : 1) * (7.5 + r() * 38),
      z: -r() * LOOP,
      s: 0.7 + r() * 0.9,
      rot: r() * Math.PI,
    }))
    return { foliageGeo, trunkGeo, foliageMat, trunkMat, items }
  }, [])

  useFrame((_, delta) => {
    const w = rt.current.world
    triColor(foliageMat.color, P.foliage, w)
    triColor(trunkMat.color, P.trunk, w)
    // Le feuillage se clairsème au crépuscule et disparaît en enfer.
    const leaf = Math.max(0.0001, 1 - smooth(0.32, 0.66, w))
    const dz = ms(rt.current.speed) * delta
    const f = foliage.current
    const t = trunks.current
    if (!f || !t) return
    items.forEach((it, i) => {
      it.z += dz
      if (it.z > 20) it.z -= LOOP
      dummy.position.set(it.x, 0, it.z)
      dummy.rotation.set(0, it.rot, 0)
      dummy.scale.set(it.s, it.s, it.s)
      dummy.updateMatrix()
      t.setMatrixAt(i, dummy.matrix)
      dummy.scale.set(it.s * leaf, it.s * (0.35 + 0.65 * leaf), it.s * leaf)
      dummy.updateMatrix()
      f.setMatrixAt(i, dummy.matrix)
    })
    f.instanceMatrix.needsUpdate = true
    t.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={foliage} args={[foliageGeo, foliageMat, TREE_COUNT]} frustumCulled={false} />
      <instancedMesh ref={trunks} args={[trunkGeo, trunkMat, TREE_COUNT]} frustumCulled={false} />
    </group>
  )
}

/* ---------------------------------------------------------------- */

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
