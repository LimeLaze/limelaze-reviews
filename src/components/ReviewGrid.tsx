import { useMemo, useState } from 'react'
import type { GameReview, SoundtracksData, SortingData } from '../types'
import { exportGridImage } from '../utils/exportGridImage'
import {
  DEFAULT_RANKING,
  DEFAULT_SORTING_DESCRIPTIONS,
  type SortMode,
  sortReviews,
} from '../utils/reviewSort'
import { CoverCard } from './CoverCard'

type ReviewGridProps = {
  year: number
  reviews: GameReview[]
  sorting?: SortingData
  soundtracks?: SoundtracksData
}

export type { SortMode }

interface SortOption {
  id: SortMode
  label: string
  title: string
}

const SORT_OPTIONS: SortOption[] = [
  { id: 'release', label: 'Review Release Order', title: 'Sort by review release order' },
  { id: 'perfect', label: 'Perfectly Ranked', title: 'Sort by my personal definitive ranking' },
  { id: 'soundtrack', label: 'Soundtracks Ranked', title: 'Sort by my personal soundtrack ranking' },
  { id: 'rating', label: 'Rating', title: 'Sort by rating (highest first)' },
  { id: 'alphabetical', label: 'Alphabetical', title: 'Sort alphabetically (A-Z)' },
]

export function ReviewGrid({ year, reviews, sorting, soundtracks }: ReviewGridProps) {
  const [sortMode, setSortMode] = useState<SortMode>('release')
  const [exporting, setExporting] = useState(false)

  const rankingList = sorting?.ranking ?? DEFAULT_RANKING
  const soundtrackRankingList = soundtracks?.ranking ?? DEFAULT_RANKING

  const sortedReviews = useMemo(() => {
    return sortReviews(reviews, sortMode, rankingList, soundtrackRankingList)
  }, [reviews, sortMode, rankingList, soundtrackRankingList])

  const activeSortOption =
    SORT_OPTIONS.find((option) => option.id === sortMode) ?? SORT_OPTIONS[0]

  const activeDescription =
    sortMode === 'soundtrack'
      ? soundtracks?.description ??
        soundtracks?.descriptions?.soundtrack ??
        sorting?.descriptions?.soundtrack ??
        DEFAULT_SORTING_DESCRIPTIONS.soundtrack
      : sorting?.descriptions?.[sortMode] ?? DEFAULT_SORTING_DESCRIPTIONS[sortMode]

  const handleExportImage = async () => {
    if (exporting || sortedReviews.length === 0) return
    setExporting(true)
    try {
      const showRank = sortMode === 'perfect' || sortMode === 'soundtrack'
      const sortSlug = activeSortOption.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      await exportGridImage({
        title: `Games I've played in ${year}`,
        subtitle: activeSortOption.label,
        columns: 6,
        filename: `games-played-in-${year}-${sortSlug}.png`,
        items: sortedReviews.map((review, index) => ({
          title: review.title,
          coverUrl: review.coverUrl,
          rating: review.rating,
          rank: showRank ? index + 1 : undefined,
        })),
      })
    } catch (err) {
      console.error('Failed to export review grid image:', err)
    } finally {
      setExporting(false)
    }
  }

  if (reviews.length === 0) {
    return (
      <div className="empty-grid">
        <p className="empty-title">No one hears a word, they say...</p>
        <p className="empty-subtitle">Check back later for {year} game reviews.</p>
      </div>
    )
  }

  return (
    <div className="year-grid-section">
      <h1 className="grid-title">Games I've played in {year}</h1>
      <p className="grid-total-reviews">Total number of games: {reviews.length}</p>
      <div className="grid-sort-controls" role="group" aria-label="Sort reviews">
        <span className="sort-label">Sort by</span>
        {SORT_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`sort-button ${sortMode === option.id ? 'is-active' : ''}`}
            aria-pressed={sortMode === option.id}
            title={option.title}
            onClick={() => setSortMode(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {activeDescription && (
        <p className="sort-description">{activeDescription}</p>
      )}
      <ul className="review-grid">
        {sortedReviews.map((review, index) => (
          <li key={review.id}>
            <CoverCard
              review={review}
              rank={sortMode === 'perfect' || sortMode === 'soundtrack' ? index + 1 : undefined}
            />
          </li>
        ))}
      </ul>
      <div className="export-actions">
        <button
          type="button"
          className="export-image-btn"
          onClick={() => {
            void handleExportImage()
          }}
          disabled={exporting}
          title="Download this grid as a PNG image"
        >
          <svg
            className="export-image-icon"
            viewBox="0 0 16 16"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8 2.5v7.5m0 0-3-3m3 3 3-3M2.5 12.5h11" />
          </svg>
          <span>{exporting ? 'Saving…' : 'Save as Image'}</span>
        </button>
      </div>
    </div>
  )
}
