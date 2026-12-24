import { centerSquare, PHOTO_SIDE, reduceSize, THUMBNAIL_SIDE, type Bytes, type Photo } from '../domain/photo'

const QUALITY = 0.8

/** Creates a canvas with a white background, because a JPEG file has no transparent parts. */
function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser cannot draw')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  return { canvas, context }
}

async function toJpeg(canvas: HTMLCanvasElement): Promise<Bytes> {
  const file = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/jpeg', QUALITY) })
  if (!file) throw new Error('The browser cannot create the photo')
  return new Uint8Array(await file.arrayBuffer())
}

/**
 * Prepares a photo to be saved: upright, reduced and with its thumbnail. As it is drawn again, what the
 * file hides, such as where it was taken, is lost.
 * It fails if the file cannot be read as an image.
 */
export async function reducePhoto(file: Blob): Promise<Photo> {
  const url = URL.createObjectURL(file)
  try {
    const source = new Image()
    source.src = url
    await source.decode()

    const { width, height } = reduceSize({ width: source.naturalWidth, height: source.naturalHeight }, PHOTO_SIDE)
    const photo = createCanvas(width, height)
    photo.context.drawImage(source, 0, 0, width, height)

    const { x, y, side } = centerSquare({ width, height })
    const thumbnail = createCanvas(THUMBNAIL_SIDE, THUMBNAIL_SIDE)
    thumbnail.context.drawImage(photo.canvas, x, y, side, side, 0, 0, THUMBNAIL_SIDE, THUMBNAIL_SIDE)

    return { id: crypto.randomUUID(), image: await toJpeg(photo.canvas), thumbnail: await toJpeg(thumbnail.canvas) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Returns an address to show a saved photo. */
export function photoUrl(bytes: Bytes): string {
  return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))
}
