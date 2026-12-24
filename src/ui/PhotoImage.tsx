import { useEffect, useState } from 'react'
import { readImage } from '../data/photos'
import type { Bytes } from '../domain/photo'
import { photoUrl } from '../platform/images'

interface PhotoImageProps {
  id: string
  /** Content of a photo that is not saved yet. Without it, the saved one is read. */
  bytes?: Bytes
  alt: string
}

/** A whole photo. While it is read, or if it cannot be read, its alternative text remains. */
export function PhotoImage({ id, bytes, alt }: PhotoImageProps) {
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    let shown = true
    let created: string | undefined
    const show = (content: Bytes) => {
      if (!shown) return
      created = photoUrl(content)
      setUrl(created)
    }
    const read = bytes ? Promise.resolve(bytes) : readImage(id)
    read.then(show, () => undefined)
    return () => {
      shown = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [id, bytes])

  return <img src={url} alt={alt} draggable={false} />
}
