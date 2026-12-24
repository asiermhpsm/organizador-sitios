import { use } from 'react'
import { ThumbnailsContext } from './useThumbnails'

/** Small square of the main photo of a row. Nothing without photos, and a grey square until it is read. */
export function Thumbnail({ photos }: { photos?: string[] }) {
  const thumbnails = use(ThumbnailsContext)
  if (!photos) return null
  const url = thumbnails.get(photos[0])
  return (
    <span className="thumbnail">
      {/* Only those in sight are loaded: with hundreds of them, Safari would take seconds to show the list. */}
      {url && <img src={url} alt="" loading="lazy" />}
    </span>
  )
}
