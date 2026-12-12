import { resolveAssetUrl } from './pageBackground'

export type ExportGridItem = {
  title: string
  coverUrl: string
  rating?: number
  rank?: number
}

export type ExportGridOptions = {
  title: string
  subtitle?: string
  items: ExportGridItem[]
  columns: number
  filename: string
}

const FONT_FAMILY = '"Geist Variable", "Segoe UI", system-ui, sans-serif'
const BG_COLOR = '#181818'
const CARD_BG = '#242424'
const CARD_BORDER = '#333333'
const HEADING_COLOR = '#ffffff'
const ACCENT_COLOR = '#c6f54a'
const GOLD_COLOR = '#ffd700'

let manifestPromise: Promise<Record<string, string>> | null = null

function loadCoverManifest(): Promise<Record<string, string>> {
  if (!manifestPromise) {
    const url = `${import.meta.env.BASE_URL}covers/manifest.json`
    manifestPromise = fetch(url)
      .then((res) => (res.ok ? (res.json() as Promise<Record<string, string>>) : {}))
      .catch(() => ({}))
  }
  return manifestPromise
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const imgRatio = img.naturalWidth / img.naturalHeight
  const boxRatio = w / h

  let sx = 0
  let sy = 0
  let sw = img.naturalWidth
  let sh = img.naturalHeight

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio
    sx = (img.naturalWidth - sw) / 2
  } else if (imgRatio < boxRatio) {
    sh = img.naturalWidth / boxRatio
    sy = (img.naturalHeight - sh) / 2
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

function drawFallbackTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = CARD_BG
  ctx.fillRect(x, y, w, h)

  ctx.fillStyle = '#a0a0a0'
  ctx.font = `600 20px ${FONT_FAMILY}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const words = title.split(/\s+/)
  const lines: string[] = []
  let current = ''
  const maxWidth = w - 28

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)

  const lineHeight = 26
  const startY = y + h / 2 - ((lines.length - 1) * lineHeight) / 2
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x + w / 2, startY + i * lineHeight, maxWidth)
  }
}

export async function exportGridImage({
  title,
  subtitle,
  items,
  columns,
  filename,
}: ExportGridOptions): Promise<void> {
  if (items.length === 0) {
    return
  }

  await document.fonts.ready
  const manifest = await loadCoverManifest()

  const loadedImages = await Promise.all(
    items.map(async (item) => {
      const trimmed = item.coverUrl.trim()
      const localPath = manifest[trimmed]
      if (localPath) {
        const localImg = await loadImage(resolveAssetUrl(localPath))
        if (localImg) return localImg
      }
      return loadImage(resolveAssetUrl(trimmed))
    }),
  )

  const canvasWidth = 1920
  const paddingX = 72
  const paddingTop = 64
  const paddingBottom = 72
  const gap = 22

  const cardWidth = Math.floor((canvasWidth - paddingX * 2 - gap * (columns - 1)) / columns)
  const cardHeight = Math.round(cardWidth * 1.5)
  const gridWidth = cardWidth * columns + gap * (columns - 1)
  const gridStartX = Math.floor((canvasWidth - gridWidth) / 2)

  const rows = Math.ceil(items.length / columns)
  const headerHeight = subtitle ? 128 : 92
  const gridHeight = rows * cardHeight + Math.max(0, rows - 1) * gap
  const canvasHeight = paddingTop + headerHeight + gridHeight + paddingBottom

  const canvas = document.createElement('canvas')
  canvas.width = canvasWidth
  canvas.height = canvasHeight

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not initialize canvas context')
  }

  // Background
  ctx.fillStyle = BG_COLOR
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  // Header
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = HEADING_COLOR
  ctx.font = `700 54px ${FONT_FAMILY}`
  ctx.fillText(title, canvasWidth / 2, paddingTop)

  if (subtitle) {
    ctx.fillStyle = ACCENT_COLOR
    ctx.font = `650 24px ${FONT_FAMILY}`
    ctx.fillText(subtitle, canvasWidth / 2, paddingTop + 70)
  }

  const gridStartY = paddingTop + headerHeight

  // Scale badge sizes subtly with cardWidth so 5-col and 6-col both look balanced
  const ratingFontSize = Math.round(cardWidth * 0.088)
  const rankFontSize = Math.round(cardWidth * 0.13)
  const badgeInset = Math.round(cardWidth * 0.038)

  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const img = loadedImages[i]
    const col = i % columns
    const row = Math.floor(i / columns)
    const x = gridStartX + col * (cardWidth + gap)
    const y = gridStartY + row * (cardHeight + gap)

    if (img) {
      drawCoverFit(ctx, img, x, y, cardWidth, cardHeight)
    } else {
      drawFallbackTitle(ctx, item.title, x, y, cardWidth, cardHeight)
    }

    // Subtle border matching .cover-card
    ctx.strokeStyle = CARD_BORDER
    ctx.lineWidth = 2
    ctx.strokeRect(x + 1, y + 1, cardWidth - 2, cardHeight - 2)

    // Top-left rating badge
    if (item.rating != null) {
      const label = `${item.rating}/10`
      ctx.font = `700 ${ratingFontSize}px ${FONT_FAMILY}`
      const textWidth = ctx.measureText(label).width
      const padX = Math.round(ratingFontSize * 0.5)
      const padY = Math.round(ratingFontSize * 0.25)
      const boxW = textWidth + padX * 2
      const boxH = ratingFontSize + padY * 2

      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)'
      ctx.fillRect(x + badgeInset, y + badgeInset, boxW, boxH)

      ctx.fillStyle = HEADING_COLOR
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, x + badgeInset + padX, y + badgeInset + boxH / 2 + 1)
    }

    // Bottom-right rank badge
    if (item.rank != null) {
      const label = `#${item.rank}`
      ctx.font = `750 ${rankFontSize}px ${FONT_FAMILY}`
      const textWidth = ctx.measureText(label).width
      const padX = Math.round(rankFontSize * 0.42)
      const padY = Math.round(rankFontSize * 0.22)
      const boxW = textWidth + padX * 2
      const boxH = rankFontSize + padY * 2
      const boxX = x + cardWidth - badgeInset - boxW
      const boxY = y + cardHeight - badgeInset - boxH

      ctx.fillStyle = 'rgba(0, 0, 0, 0.82)'
      ctx.fillRect(boxX, boxY, boxW, boxH)

      ctx.fillStyle = item.rank <= 3 ? GOLD_COLOR : HEADING_COLOR
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, boxX + padX, boxY + boxH / 2 + 1)
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png')
  })

  if (!blob) {
    throw new Error('Failed to generate PNG image')
  }

  const downloadUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = downloadUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
}
