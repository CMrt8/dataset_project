/**
 * Textures dessinées en Canvas 2D pour l'écran de gauche du cockpit
 * (lecture de la prédiction) et pour la route.
 */
import * as THREE from 'three'
import type { FailureRisk, PredictionResponse, ReplacementResponse } from '../../api/types'
import { EOL_SOH_PCT, SOH_MAX, SOH_MIN } from '../../api/types'
import { fmtDec, fmtInt, replacementView, riskMeta, sohColor } from '../../lib/health'

const MONO = '"JetBrains Mono", ui-monospace, monospace'
const SANS = '"Space Grotesk", system-ui, sans-serif'

export interface ScreenState {
  prediction: PredictionResponse | null
  replacement: ReplacementResponse | null
  /** Voiture lue, ex. « Citadine · 2021 · 110 000 km ». */
  carLabel: string
  mode: 'mock' | 'api'
  /** Bulle d'explication ouverte. */
  info: boolean
  /** 0 = éteint, 1 = allumé (animation de boot). */
  power: number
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

/** Taille du canvas de l'écran de gauche (même proportion que l'écran : 60 × 26 cm). */
export const CLUSTER_W = 1200
export const CLUSTER_H = 520
/** Zone sensible de la bulle d'explication : la valeur « cycles de charge » et son « i ». */
export const CLUSTER_INFO = { x0: 322, y0: 174, x1: 880, y1: 324 }
const BLOCKS_DY = 24

const INFO_TEXT = 'Nombre de cycles de charge avant que la santé de la batterie passe sous 80 %.'

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Écrit un texte sur plusieurs lignes ; renvoie l'ordonnée de la dernière ligne. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number): number {
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxW) {
      ctx.fillText(line, x, y)
      line = word
      y += lineH
    } else line = next
  }
  if (line) ctx.fillText(line, x, y)
  return y
}

/**
 * Écran de gauche, derrière le volant : lecture seule. Risque de casse, durée de vie restante,
 * date de remplacement estimée (sous la durée de vie), santé. Les réglages sont sur l'écran de droite.
 */
export function paintCluster(ctx: CanvasRenderingContext2D, s: ScreenState) {
  const W = CLUSTER_W
  const H = CLUSTER_H
  ctx.clearRect(0, 0, W, H)
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#05070b')
  bg.addColorStop(1, '#020305')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  if (s.power <= 0.01) return

  ctx.save()
  ctx.globalAlpha = Math.min(1, s.power)
  const p = s.prediction

  // En-tête : la voiture lue, et l'origine des chiffres.
  ctx.textAlign = 'left'
  ctx.fillStyle = '#c3cbd9'
  ctx.font = `600 28px ${SANS}`
  ctx.fillText(s.carLabel, 48, 56)
  ctx.textAlign = 'right'
  ctx.font = `500 18px ${MONO}`
  ctx.fillStyle = s.mode === 'api' ? '#22c55e' : '#a78bfa'
  ctx.fillText(s.mode === 'api' ? '● API' : '● SIMULATION', W - 48, 54)
  ctx.strokeStyle = '#141b2a'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(48, 86)
  ctx.lineTo(W - 48, 86)
  ctx.stroke()

  // Les trois blocs sont centrés dans la hauteur restante (la bulle s'ouvre en dessous).
  ctx.translate(0, BLOCKS_DY)

  const heading = (text: string, x: number) => {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#6b7891'
    ctx.font = `500 18px ${MONO}`
    ctx.fillText(text, x, 142)
  }

  // ---------- Risque de casse ; null = modèle pas encore déployé. ----------
  const risk: FailureRisk | null = p?.failure_risk ?? null
  const meta = riskMeta(risk)
  heading('RISQUE DE CASSE', 48)
  rounded(ctx, 48, 172, 240, 88, 44)
  ctx.fillStyle = `${meta.color}22`
  ctx.fill()
  ctx.strokeStyle = `${meta.color}aa`
  ctx.lineWidth = 2.5
  if (!risk) ctx.setLineDash([8, 7])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.textAlign = 'center'
  ctx.fillStyle = meta.color
  let size = 34
  do ctx.font = `600 ${size}px ${SANS}`
  while (ctx.measureText(meta.label).width > 204 && --size > 18)
  ctx.fillText(meta.label, 168, 172 + 44 + size * 0.35)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#6b7891'
  ctx.font = `400 20px ${SANS}`
  wrapText(ctx, meta.hint, 48, 304, 240, 27)

  // ---------- Durée de vie restante : « 953 cycles de charge », sur une ligne. ----------
  const x2 = 334
  heading('DURÉE DE VIE RESTANTE', x2)
  const rul = p?.rul_cycles == null ? '—' : fmtInt.format(Math.round(p.rul_cycles * s.power))
  const unit = 'cycles de charge'
  ctx.font = `500 30px ${SANS}`
  const unitW = ctx.measureText(unit).width
  size = 100
  do ctx.font = `600 ${size}px ${MONO}`
  while (ctx.measureText(rul).width + 18 + unitW > 480 && (size -= 4) > 64)
  const rulW = ctx.measureText(rul).width
  ctx.fillStyle = '#eef2f8'
  ctx.fillText(rul, x2, 262)
  ctx.fillStyle = '#c3cbd9'
  ctx.font = `500 30px ${SANS}`
  ctx.fillText(unit, x2 + rulW + 18, 262)
  // Le « i » : la bulle s'ouvre au survol.
  const ix = 848
  const iy = 240
  ctx.beginPath()
  ctx.arc(ix, iy, 19, 0, Math.PI * 2)
  ctx.fillStyle = s.info ? '#1b2740' : '#0a0f19'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = s.info ? '#8fb4ff' : '#3a475f'
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.fillStyle = s.info ? '#dbe6ff' : '#8d9bb3'
  ctx.font = `italic 600 24px Georgia, serif`
  ctx.fillText('i', ix, iy + 8)

  // ---------- Remplacement estimé, sous la durée de vie (la bulle d'explication le recouvre quand elle est ouverte). ----------
  const rep = replacementView(s.replacement)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#6b7891'
  ctx.font = `500 18px ${MONO}`
  ctx.fillText('REMPLACEMENT ESTIMÉ', x2, 330)
  ctx.fillStyle = s.replacement ? rep.color : '#8d9bb3'
  size = 34
  do ctx.font = `600 ${size}px ${SANS}`
  while (ctx.measureText(rep.headline).width > 548 && --size > 20)
  const headW = ctx.measureText(rep.headline).width
  ctx.fillText(rep.headline, x2, 368)
  ctx.fillStyle = '#6b7891'
  ctx.font = `400 20px ${SANS}`
  // Le détail suit sur la même ligne s'il tient, sinon il passe dessous.
  if (headW + 16 + ctx.measureText(rep.detail).width <= 548) ctx.fillText(rep.detail, x2 + headW + 16, 368)
  else wrapText(ctx, rep.detail, x2, 398, 548, 26)

  if (s.info) {
    const bx = x2
    const by = 300
    const bw = 548
    rounded(ctx, bx, by, bw, 108, 16)
    ctx.fillStyle = '#0e1523'
    ctx.fill()
    ctx.strokeStyle = '#2b3a58'
    ctx.lineWidth = 2
    ctx.stroke()
    // Pointe vers le « i ».
    ctx.beginPath()
    ctx.moveTo(ix - 12, by + 1)
    ctx.lineTo(ix, by - 13)
    ctx.lineTo(ix + 12, by + 1)
    ctx.closePath()
    ctx.fillStyle = '#0e1523'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(ix - 12, by)
    ctx.lineTo(ix, by - 13)
    ctx.lineTo(ix + 12, by)
    ctx.stroke()
    ctx.textAlign = 'left'
    ctx.fillStyle = '#dbe2ec'
    ctx.font = `400 23px ${SANS}`
    wrapText(ctx, INFO_TEXT, bx + 24, by + 44, bw - 48, 32)
  }

  // ---------- Santé : anneau 240°, le chiffre au centre avec de l'air autour. ----------
  const soh = p?.soh_pct ?? 100
  const color = sohColor(soh)
  const cx = 1040
  const cy = 262
  const R = 124
  const a0 = Math.PI * 0.75
  const a1 = Math.PI * 2.25
  arc(ctx, cx, cy, R, a0, a1, 16, '#141a26')
  const frac = Math.max(0, Math.min(1, (soh - SOH_MIN) / (SOH_MAX - SOH_MIN))) * s.power
  arc(ctx, cx, cy, R, a0, a0 + (a1 - a0) * frac, 16, color, 18)
  // Repère du seuil de fin de vie (80 %).
  const eolA = a0 + (a1 - a0) * ((EOL_SOH_PCT - SOH_MIN) / (SOH_MAX - SOH_MIN))
  ctx.strokeStyle = '#ef4444'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx + Math.cos(eolA) * (R - 15), cy + Math.sin(eolA) * (R - 15))
  ctx.lineTo(cx + Math.cos(eolA) * (R + 15), cy + Math.sin(eolA) * (R + 15))
  ctx.stroke()
  const sohText = p?.soh_pct == null ? '—' : fmtDec.format(soh * s.power + SOH_MIN * (1 - s.power))
  ctx.textAlign = 'center'
  ctx.fillStyle = '#eef2f8'
  // Au moins 34 px entre le chiffre et l'anneau, quel que soit le nombre de chiffres.
  size = 62
  do ctx.font = `600 ${size}px ${MONO}`
  while (ctx.measureText(sohText).width > 2 * (R - 8 - 34) && (size -= 2) > 40)
  ctx.fillText(sohText, cx, cy + size * 0.34)
  ctx.fillStyle = '#7c8aa5'
  ctx.font = `500 20px ${MONO}`
  ctx.fillText('% DE SANTÉ', cx, cy + R + 52)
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

/** Relief de textile tissé (pavillon, montants) : trame fine, à utiliser en bumpMap. */
export function makeFabricBump(): THREE.CanvasTexture {
  const { ctx, texture } = makeCanvasTexture(128, 128)
  let seed = 7
  const rnd = () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      // Armure toile : un fil sur deux passe dessus, avec un peu d'irrégularité.
      const over = ((x >> 1) + (y >> 1)) % 2 === 0
      const g = (over ? 165 : 95) + Math.floor((rnd() - 0.5) * 50)
      ctx.fillStyle = `rgb(${g},${g},${g})`
      ctx.fillRect(x, y, 2, 2)
    }
  }
  texture.colorSpace = THREE.NoColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** Un point de couture (fil clair sur fond transparent), à répéter le long de u. */
export function makeStitch(): THREE.CanvasTexture {
  const { ctx, texture } = makeCanvasTexture(64, 16)
  ctx.clearRect(0, 0, 64, 16)
  ctx.fillStyle = '#d8c9b0'
  ctx.beginPath()
  ctx.roundRect(8, 3, 44, 10, 5)
  ctx.fill()
  // Léger ombrage du fil torsadé.
  ctx.fillStyle = 'rgba(90,70,50,0.35)'
  for (let x = 14; x < 50; x += 9) ctx.fillRect(x, 3, 2, 10)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  return texture
}
