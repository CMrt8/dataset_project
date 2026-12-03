/**
 * Textures dessinées en Canvas 2D pour les écrans du cockpit
 * (combiné d'instruments, HUD pare-brise) et pour la route.
 */
import * as THREE from 'three'
import type { FailureRisk, PredictionResponse } from '../../api/types'
import { EOL_SOH_PCT, SOH_MAX, SOH_MIN } from '../../api/types'
import { fmtDec, fmtInt, riskMeta, sohColor } from '../../lib/health'

const MONO = '"JetBrains Mono", ui-monospace, monospace'
const SANS = '"Space Grotesk", system-ui, sans-serif'

export interface ScreenState {
  prediction: PredictionResponse | null
  chemistry: string
  packKwh: number
  tempC: number
  /** 0 = éteint, 1 = allumé (animation de boot). */
  power: number
  /** km/h simulés, pour l'animation. */
  speed: number
  time: number
}

export function makeCanvasTexture(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  return { canvas, ctx, texture }
}

function arc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number, w: number, color: string, glow = 0) {
  ctx.save()
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  if (glow) {
    ctx.shadowBlur = glow
    ctx.shadowColor = color
  }
  ctx.beginPath()
  ctx.arc(x, y, r, a0, a1)
  ctx.stroke()
  ctx.restore()
}

/** Combiné d'instruments (écran derrière le volant), 1024 × 400. */
export function paintCluster(ctx: CanvasRenderingContext2D, s: ScreenState) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  ctx.clearRect(0, 0, W, H)
  // Fond écran : noir profond avec léger dégradé.
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#05070b')
  bg.addColorStop(1, '#020305')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  if (s.power <= 0.01) return

  ctx.save()
  ctx.globalAlpha = Math.min(1, s.power)

  const p = s.prediction
  const soh = p?.soh_pct ?? 100
  // null = modèle de risque pas encore déployé : affiché « bientôt disponible ».
  const risk: FailureRisk | null = p?.failure_risk ?? null
  const color = sohColor(soh)
  const cx = W / 2
  const cy = H / 2 + 14
  const R = 150

  // Jauge SOH centrale, 240°.
  const a0 = Math.PI * 0.75
  const a1 = Math.PI * 2.25
  arc(ctx, cx, cy, R, a0, a1, 14, '#141a26')
  const frac = Math.max(0, Math.min(1, (soh - SOH_MIN) / (SOH_MAX - SOH_MIN))) * s.power
  arc(ctx, cx, cy, R, a0, a0 + (a1 - a0) * frac, 14, color, 18)
  // Repère fin de vie.
  const eolA = a0 + (a1 - a0) * ((EOL_SOH_PCT - SOH_MIN) / (SOH_MAX - SOH_MIN))
  ctx.save()
  ctx.strokeStyle = '#ef4444'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx + Math.cos(eolA) * (R - 16), cy + Math.sin(eolA) * (R - 16))
  ctx.lineTo(cx + Math.cos(eolA) * (R + 16), cy + Math.sin(eolA) * (R + 16))
  ctx.stroke()
  ctx.restore()
  // Graduations.
  ctx.save()
  ctx.strokeStyle = '#2a3447'
  ctx.lineWidth = 2
  for (let i = 0; i <= 9; i++) {
    const a = a0 + ((a1 - a0) * i) / 9
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * (R - 24), cy + Math.sin(a) * (R - 24))
    ctx.lineTo(cx + Math.cos(a) * (R - 32), cy + Math.sin(a) * (R - 32))
    ctx.stroke()
  }
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#eef2f8'
  ctx.font = `600 84px ${MONO}`
  ctx.fillText(fmtDec.format(soh * s.power + SOH_MIN * (1 - s.power)), cx, cy + 22)
  ctx.font = `500 20px ${MONO}`
  ctx.fillStyle = '#7c8aa5'
  ctx.fillText('SOH  %', cx, cy + 58)
  ctx.font = `500 15px ${SANS}`
  ctx.fillStyle = '#56637c'
  ctx.fillText('ÉTAT DE SANTÉ', cx, cy + 118)

  // Gauche : RUL.
  const lx = 190
  ctx.textAlign = 'left'
  ctx.fillStyle = '#56637c'
  ctx.font = `500 16px ${SANS}`
  ctx.fillText('DURÉE DE VIE RESTANTE', 70, 92)
  ctx.fillStyle = '#eef2f8'
  ctx.font = `600 64px ${MONO}`
  ctx.fillText(p?.rul_cycles == null ? '—' : fmtInt.format(Math.round(p.rul_cycles * s.power)), 70, 160)
  ctx.fillStyle = '#7c8aa5'
  ctx.font = `500 18px ${MONO}`
  ctx.fillText('cycles', 70, 190)
  // Barre RUL.
  const rulFrac = Math.min(1, (p?.rul_cycles ?? 0) / 1500)
  ctx.fillStyle = '#141a26'
  ctx.fillRect(70, 212, 240, 8)
  ctx.fillStyle = color
  ctx.fillRect(70, 212, 240 * rulFrac * s.power, 8)
  void lx

  // Risque (gauche bas).
  const meta = riskMeta(risk)
  ctx.fillStyle = meta.color
  ctx.beginPath()
  ctx.arc(80, 272, 7, 0, Math.PI * 2)
  if (risk) ctx.fill()
  else {
    ctx.lineWidth = 2
    ctx.strokeStyle = meta.color
    ctx.stroke()
  }
  if (risk === 'High') {
    ctx.save()
    ctx.globalAlpha *= 0.5 + 0.5 * Math.sin(s.time * 6)
    ctx.shadowBlur = 18
    ctx.shadowColor = meta.color
    ctx.beginPath()
    ctx.arc(80, 272, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#eef2f8'
  ctx.font = `600 20px ${SANS}`
  ctx.fillText(risk ? meta.label.toUpperCase() : `RISQUE DE CASSE · ${meta.label.toUpperCase()}`, 98, 279)
  ctx.fillStyle = '#56637c'
  ctx.font = `400 15px ${SANS}`
  ctx.fillText(risk ? meta.hint : 'Modèle en cours de déploiement.', 70, 306)

  // Droite : batterie, chimie, température, vitesse.
  const rx = W - 70
  ctx.textAlign = 'right'
  ctx.fillStyle = '#56637c'
  ctx.font = `500 16px ${SANS}`
  ctx.fillText('PACK', rx, 92)
  ctx.fillStyle = '#eef2f8'
  ctx.font = `600 40px ${MONO}`
  ctx.fillText(`${s.chemistry}`, rx, 138)
  ctx.fillStyle = '#7c8aa5'
  ctx.font = `500 18px ${MONO}`
  ctx.fillText(`${s.packKwh} kWh`, rx, 166)
  // Icône batterie.
  const bx = rx - 250
  const by = 100
  ctx.strokeStyle = '#3a475f'
  ctx.lineWidth = 3
  ctx.strokeRect(bx, by, 120, 54)
  ctx.fillStyle = '#3a475f'
  ctx.fillRect(bx + 120, by + 18, 8, 18)
  ctx.fillStyle = color
  ctx.fillRect(bx + 5, by + 5, 110 * (soh / 100) * s.power, 44)

  ctx.fillStyle = '#56637c'
  ctx.font = `500 16px ${SANS}`
  ctx.fillText('EXTÉRIEUR', rx, 236)
  ctx.fillStyle = '#eef2f8'
  ctx.font = `600 34px ${MONO}`
  ctx.fillText(`${Math.round(s.tempC)}°C`, rx, 272)
  ctx.fillStyle = '#56637c'
  ctx.font = `500 16px ${SANS}`
  ctx.fillText(`${Math.round(s.speed)} km/h`, rx, 306)

  // Bas : heure et mode.
  ctx.textAlign = 'left'
  ctx.fillStyle = '#3a475f'
  ctx.font = `500 14px ${MONO}`
  ctx.fillText('D.A.T.A.S.E.T.  ·  HGB-SOH-V1', 70, H - 28)
  ctx.textAlign = 'right'
  ctx.fillText('RISQUE  ·  RUL  ·  SOH', rx, H - 28)
  ctx.restore()
}

/** HUD projeté sur le pare-brise, 768 × 320, fond transparent. */
export function paintHud(ctx: CanvasRenderingContext2D, s: ScreenState) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  ctx.clearRect(0, 0, W, H)
  if (s.power <= 0.01) return
  const p = s.prediction
  const soh = p?.soh_pct ?? 100
  const color = sohColor(soh)
  ctx.save()
  ctx.globalAlpha = Math.min(1, s.power)
  ctx.shadowBlur = 16
  ctx.shadowColor = color

  // MVP : la durée de vie restante au centre, le SOH en indicateur à gauche.
  ctx.textAlign = 'center'
  ctx.fillStyle = color
  ctx.font = `600 104px ${MONO}`
  ctx.fillText(p?.rul_cycles == null ? '—' : fmtInt.format(p.rul_cycles), W / 2, 146)
  ctx.font = `500 22px ${MONO}`
  ctx.fillText('CYCLES RESTANTS', W / 2, 188)

  ctx.textAlign = 'left'
  ctx.font = `600 44px ${MONO}`
  ctx.fillText(fmtDec.format(soh), 40, 110)
  ctx.font = `500 18px ${MONO}`
  ctx.fillText('SOH · %', 40, 140)

  const hudRisk = p?.failure_risk ?? null
  const meta = riskMeta(hudRisk)
  ctx.textAlign = 'right'
  ctx.fillStyle = meta.color
  ctx.shadowColor = meta.color
  ctx.font = `600 30px ${MONO}`
  ctx.fillText(hudRisk ? meta.label.toUpperCase() : 'BIENTÔT', W - 40, 110)
  ctx.font = `500 18px ${MONO}`
  ctx.fillText('RISQUE', W - 40, 140)

  // Chevrons de voie.
  ctx.strokeStyle = color
  ctx.lineWidth = 4
  ctx.shadowColor = color
  for (let i = 0; i < 3; i++) {
    const y = 250 + i * 18
    const w = 40 + i * 30
    ctx.beginPath()
    ctx.moveTo(W / 2 - w, y + 12)
    ctx.lineTo(W / 2, y)
    ctx.lineTo(W / 2 + w, y + 12)
    ctx.stroke()
  }
  ctx.restore()
}

/** Asphalte avec marquages, texture répétée le long de la route (1 tuile = 8 m × 8 m). */
export function makeRoadTexture(asphalt?: CanvasImageSource): THREE.CanvasTexture {
  const { canvas, ctx, texture } = makeCanvasTexture(512, 512)
  if (asphalt) {
    // Photo d'asphalte (4 m) répétée 2 × 2 dans la tuile de 8 m.
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) ctx.drawImage(asphalt, i * 256, j * 256, 256, 256)
  } else {
    ctx.fillStyle = '#1b1c1f'
    ctx.fillRect(0, 0, 512, 512)
    // Grain.
    const img = ctx.getImageData(0, 0, 512, 512)
    const d = img.data
    let seed = 7
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 26
      d[i] += n
      d[i + 1] += n
      d[i + 2] += n + 2
    }
    ctx.putImageData(img, 0, 0)
  }
  // Lignes de bord (continues) et centrale (discontinue) : la tuile couvre 8 m de large.
  ctx.fillStyle = '#e6dfc4'
  ctx.fillRect(26, 0, 14, 512)
  ctx.fillRect(472, 0, 14, 512)
  ctx.fillStyle = '#f2ecd2'
  ctx.fillRect(249, 40, 14, 180)
  ctx.fillRect(249, 330, 14, 180)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(1, 60)
  void canvas
  return texture
}

/** Rugosité d'aluminium brossé : fines stries horizontales (le sens du brossage suit u). */
export function makeBrushedMetal(): THREE.CanvasTexture {
  const { ctx, texture } = makeCanvasTexture(256, 256)
  let seed = 11
  const rnd = () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
  for (let y = 0; y < 256; y++) {
    const g = 120 + Math.floor(rnd() * 70)
    ctx.fillStyle = `rgb(${g},${g},${g})`
    ctx.fillRect(0, y, 256, 1)
  }
  for (let k = 0; k < 500; k++) {
    const g = 90 + Math.floor(rnd() * 120)
    ctx.fillStyle = `rgba(${g},${g},${g},0.5)`
    ctx.fillRect(rnd() * 256, rnd() * 256, 20 + rnd() * 90, 1)
  }
  texture.colorSpace = THREE.NoColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** Grille de vitesses gravée sur le dessus du pommeau (boîte manuelle à 6 rapports + marche arrière). */
export function makeShiftPattern(): THREE.CanvasTexture {
  const { ctx, texture } = makeCanvasTexture(256, 256)
  ctx.fillStyle = '#16171a'
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#d9dde3'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  const xs = [64, 112, 160, 208]
  ctx.beginPath()
  ctx.moveTo(xs[0], 128)
  ctx.lineTo(xs[3], 128)
  for (const x of xs) {
    ctx.moveTo(x, 84)
    ctx.lineTo(x, 172)
  }
  ctx.stroke()
  ctx.fillStyle = '#d9dde3'
  ctx.font = '700 34px "Space Grotesk", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const labels: [string, number, number][] = [
    ['1', xs[0], 60], ['2', xs[0], 196], ['3', xs[1], 60], ['4', xs[1], 196],
    ['5', xs[2], 60], ['6', xs[2], 196], ['R', xs[3], 60],
  ]
  for (const [t, x, y] of labels) ctx.fillText(t, x, y)
  return texture
}
