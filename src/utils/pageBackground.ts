import type { PageBackgroundEntry, PageBackgrounds } from '../types'

export type ResolvedPageBackground = {
  url: string
  brightness?: number
  dim?: number
}

export function resolveAssetUrl(url: string): string {
  const trimmed = url.trim()
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed
  }
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const cleanPath = trimmed.replace(/^\//, '')
  return base ? `${base}/${cleanPath}` : `/${cleanPath}`
}

function normalizeEntry(entry: PageBackgroundEntry | undefined): ResolvedPageBackground | null {
  if (!entry) {
    return null
  }
  if (typeof entry === 'string') {
    const trimmed = entry.trim()
    return trimmed ? { url: resolveAssetUrl(trimmed) } : null
  }
  const trimmed = entry.url?.trim()
  if (!trimmed) {
    return null
  }
  return {
    url: resolveAssetUrl(trimmed),
    ...(typeof entry.brightness === 'number' ? { brightness: entry.brightness } : {}),
    ...(typeof entry.dim === 'number' ? { dim: entry.dim } : {}),
  }
}

export function getPageBackground(
  pathname: string,
  backgrounds?: PageBackgrounds,
): ResolvedPageBackground | null {
  if (!backgrounds) {
    return null
  }

  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

  if (normalizedPath === '/') {
    return normalizeEntry(backgrounds.home)
  }
  if (normalizedPath === '/top-20') {
    return normalizeEntry(backgrounds.top20)
  }
  if (normalizedPath === '/every-game') {
    return normalizeEntry(backgrounds.everyGame)
  }
  if (normalizedPath === '/about') {
    return normalizeEntry(backgrounds.about)
  }

  const yearMatch = /^\/(\d{4})(?:\/|$)/.exec(normalizedPath)
  if (yearMatch) {
    return normalizeEntry(backgrounds.years?.[yearMatch[1]])
  }

  return null
}

export function collectAllBackgroundUrls(backgrounds?: PageBackgrounds): string[] {
  if (!backgrounds) {
    return []
  }

  const entries: Array<PageBackgroundEntry | undefined> = [
    backgrounds.home,
    backgrounds.top20,
    backgrounds.everyGame,
    backgrounds.about,
    ...(backgrounds.years ? Object.values(backgrounds.years) : []),
  ]

  const urls = new Set<string>()
  for (const entry of entries) {
    const resolved = normalizeEntry(entry)
    if (resolved) {
      urls.add(resolved.url)
    }
  }
  return [...urls]
}
