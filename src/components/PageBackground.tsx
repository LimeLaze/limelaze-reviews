import { useEffect, type CSSProperties } from 'react'
import type { ResolvedPageBackground } from '../utils/pageBackground'

type PageBackgroundProps = {
  background: ResolvedPageBackground | null
  preloadUrls: string[]
}

export function PageBackground({ background, preloadUrls }: PageBackgroundProps) {
  // Quietly preload all configured background images once so route switches are instant
  useEffect(() => {
    const images = preloadUrls.map((url) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = url
      return img
    })
    return () => {
      images.length = 0
    }
  }, [preloadUrls])

  const layerStyle:
    | (CSSProperties & {
        '--layer-brightness'?: string
        '--layer-dim'?: string
      })
    | undefined = background
    ? {
        ...(background.brightness != null
          ? { '--layer-brightness': String(background.brightness) }
          : {}),
        ...(background.dim != null
          ? { '--layer-dim': `rgba(0, 0, 0, ${background.dim})` }
          : {}),
      }
    : undefined

  return (
    <div className="page-bg" aria-hidden="true">
      {background && (
        <div className="page-bg-layer" style={layerStyle}>
          <div
            className="page-bg-image"
            style={{ backgroundImage: `url("${background.url}")` }}
          />
          <div className="page-bg-scrim" />
        </div>
      )}
      <div className="page-bg-vignette" />
    </div>
  )
}
