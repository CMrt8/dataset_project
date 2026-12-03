import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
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

function Sky() {
  const rt = useRuntime()
  const scene = useThree((s) => s.scene)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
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
          uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir;
          uniform float sunSize; uniform float sunGlow;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = d.y;
            vec3 c = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.32, h), 0.7)) : horizon;
            float s = max(dot(d, normalize(sunDir)), 0.0);
            c += sunColor * (smoothstep(1.0 - sunSize, 1.0 - sunSize * 0.5, s) * 3.0
                 + pow(s, 90.0) * sunGlow * 0.7 + pow(s, 7.0) * sunGlow * 0.18);
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  useFrame(() => {
    const w = rt.current.world
    const u = material.uniforms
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

  useFrame(() => {
    const w = rt.current.world
    const d = darkness(w)
    if (sun.current) {
      triColor(sun.current.color, P.sunLight, w)
      sun.current.intensity = triNum(P.sunIntensity, w)
      sun.current.position.set(triNum(P.sunX, w) * 60, Math.max(4, triNum(P.sunY, w) * 60 + 10), -60)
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
      <directionalLight ref={sun} position={[20, 30, -60]} intensity={2} />
      <hemisphereLight ref={hemi} args={['#b4dcff', '#4d8a3a', 1]} />
      <spotLight ref={fillA} position={[0.8, 5, -7]} target={target} angle={0.38} penumbra={0.8} distance={14} decay={1.2} intensity={0} color="#9fb4d8" />
      <spotLight ref={fillB} position={[-2, 2.5, 3]} target={target} angle={0.6} penumbra={0.9} distance={8} decay={1.5} intensity={0} color="#6b7fa8" />
    </group>
  )
}

/* ---------------------------------------------------------------- */

function makeGroundNoise() {
  const { ctx, texture } = makeCanvasTexture(256, 256)
  const r = rng(17)
  ctx.fillStyle = '#e8e8e8'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    const g = 170 + Math.floor(r() * 85)
    ctx.fillStyle = `rgb(${g},${g},${g})`
    ctx.beginPath()
    ctx.ellipse(r() * 256, r() * 256, 2 + r() * 10, 1 + r() * 5, r() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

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

function Ground() {
  const rt = useRuntime()
  const { mat, noise, cracks } = useMemo(() => {
    const noise = makeGroundNoise()
    noise.repeat.set(60, 70)
    const cracks = makeCracks()
    cracks.repeat.set(16, 18)
    const mat = new THREE.MeshStandardMaterial({
      color: '#5aa64a',
      map: noise,
      roughness: 0.95,
      metalness: 0,
      emissive: new THREE.Color('#ff5a14'),
      emissiveMap: cracks,
      emissiveIntensity: 0,
    })
    return { mat, noise, cracks }
  }, [])

  useFrame((_, delta) => {
    const w = rt.current.world
    triColor(mat.color, P.ground, w)
    mat.emissiveIntensity = hellness(w) * 2.4
    const dz = ms(rt.current.speed) * delta
    noise.offset.y += (dz * noise.repeat.y) / GROUND_LEN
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

  useFrame(() => {
    const w = rt.current.world
    triColor(mountainMat.color, P.mountain, w)
    triColor(volcanoMat.color, P.volcano, w)
    const h = hellness(w)
    volcanoMat.emissiveIntensity = h * 3.2
    if (crater.current) crater.current.intensity = h * (60000 + Math.sin(performance.now() / 260) * 12000)
  })

  return (
    <group>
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
    if (group.current) {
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

function Trees() {
  const rt = useRuntime()
  const foliage = useRef<THREE.InstancedMesh>(null)
  const trunks = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const { foliageGeo, trunkGeo, foliageMat, trunkMat, items } = useMemo(() => {
    const foliageGeo = new THREE.ConeGeometry(1.7, 4.4, 8)
    foliageGeo.translate(0, 2.2 + 1.5, 0)
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.8, 7)
    trunkGeo.translate(0, 0.9, 0)
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#3b8f3a', roughness: 0.9, flatShading: true })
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
