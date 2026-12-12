import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { GameReview, Top20Data, Top20Game } from '../src/types.ts'

const root = resolve(import.meta.dirname, '..')
const reviewsPath = resolve(root, 'public/data/reviews.json')
const top20Path = resolve(root, 'public/data/top20.json')
const coversDir = resolve(root, 'public/covers')
const manifestPath = resolve(coversDir, 'manifest.json')

const FETCH_HEADERS = {
  'User-Agent': 'Mozilla/5.0',
  Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
}

function isRemoteUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://')
}

function hashUrl(url: string): string {
  return createHash('sha1').update(url).digest('hex').slice(0, 12)
}

function extensionFromUrlOrType(url: string, contentType: string | null): string {
  const type = (contentType ?? '').toLowerCase()
  if (type.includes('webp')) return 'webp'
  if (type.includes('png')) return 'png'
  if (type.includes('jpeg') || type.includes('jpg')) return 'jpg'
  if (type.includes('avif')) return 'avif'

  try {
    const pathname = new URL(url).pathname.toLowerCase()
    const match = /\.(webp|png|jpe?g|avif)$/.exec(pathname)
    if (match) {
      return match[1] === 'jpeg' ? 'jpg' : match[1]
    }
  } catch {
    // ignore invalid URL
  }
  return 'jpg'
}

async function fileExists(path: string): Promise<boolean> {
  try {
    const info = await stat(path)
    return info.isFile() && info.size > 0
  } catch {
    return false
  }
}

async function collectCoverUrls(): Promise<string[]> {
  const urls = new Set<string>()

  try {
    const reviews = JSON.parse(await readFile(reviewsPath, 'utf8')) as GameReview[]
    for (const review of reviews) {
      if (review.coverUrl && isRemoteUrl(review.coverUrl.trim())) {
        urls.add(review.coverUrl.trim())
      }
    }
  } catch (err) {
    console.warn(`Could not read ${reviewsPath}:`, err)
  }

  try {
    const rawTop20 = JSON.parse(await readFile(top20Path, 'utf8')) as Top20Data | Top20Game[]
    const games = Array.isArray(rawTop20) ? rawTop20 : (rawTop20.games ?? [])
    for (const game of games) {
      if (game.coverUrl && isRemoteUrl(game.coverUrl.trim())) {
        urls.add(game.coverUrl.trim())
      }
    }
  } catch (err) {
    console.warn(`Could not read ${top20Path}:`, err)
  }

  return [...urls]
}

async function loadExistingManifest(): Promise<Record<string, string>> {
  try {
    return JSON.parse(await readFile(manifestPath, 'utf8')) as Record<string, string>
  } catch {
    return {}
  }
}

async function downloadCover(url: string, hash: string): Promise<string | null> {
  try {
    const response = await fetch(url, { headers: FETCH_HEADERS })
    if (!response.ok) {
      console.warn(`Failed (${response.status}) to download ${url}`)
      return null
    }
    const ext = extensionFromUrlOrType(url, response.headers.get('content-type'))
    const filename = `${hash}.${ext}`
    const buffer = Buffer.from(await response.arrayBuffer())
    await writeFile(resolve(coversDir, filename), buffer)
    return `/covers/${filename}`
  } catch (err) {
    console.warn(`Error downloading ${url}:`, err)
    return null
  }
}

async function main(): Promise<void> {
  await mkdir(coversDir, { recursive: true })
  const existingManifest = await loadExistingManifest()
  const urls = await collectCoverUrls()

  const nextManifest: Record<string, string> = {}
  const keptFiles = new Set<string>(['manifest.json'])

  let downloaded = 0
  let cached = 0
  let failed = 0

  const CONCURRENCY = 6
  let cursor = 0

  async function worker(): Promise<void> {
    while (cursor < urls.length) {
      const idx = cursor++
      const url = urls[idx]
      const hash = hashUrl(url)

      const existingLocal = existingManifest[url]
      if (existingLocal) {
        const filename = existingLocal.replace(/^\/covers\//, '')
        if (await fileExists(resolve(coversDir, filename))) {
          nextManifest[url] = existingLocal
          keptFiles.add(filename)
          cached += 1
          continue
        }
      }

      const savedLocal = await downloadCover(url, hash)
      if (savedLocal) {
        const filename = savedLocal.replace(/^\/covers\//, '')
        nextManifest[url] = savedLocal
        keptFiles.add(filename)
        downloaded += 1
      } else {
        failed += 1
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, () => worker()))

  // Clean up stale cover files no longer referenced in reviews.json or top20.json
  const entries = await readdir(coversDir)
  let removed = 0
  for (const entry of entries) {
    if (!keptFiles.has(entry)) {
      await rm(resolve(coversDir, entry), { force: true })
      removed += 1
    }
  }

  const sortedManifest = Object.fromEntries(
    Object.entries(nextManifest).sort(([a], [b]) => a.localeCompare(b)),
  )
  await writeFile(manifestPath, `${JSON.stringify(sortedManifest, null, 2)}\n`)

  console.log(
    `Synced ${urls.length} covers: ${downloaded} downloaded, ${cached} cached, ${removed} removed${failed ? `, ${failed} failed` : ''}.`,
  )
}

await main()
