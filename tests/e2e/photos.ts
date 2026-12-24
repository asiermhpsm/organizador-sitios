import { deflateSync, crc32 } from 'node:zlib'
import { expect, type Locator, type Page } from '@playwright/test'

type Color = readonly [number, number, number]

/** Plain colours, easy to tell apart even after being saved as JPEG. */
export const RED: Color = [220, 30, 30]
export const GREEN: Color = [30, 160, 60]
export const BLUE: Color = [40, 70, 220]

/** Image file of only one colour, as the picker of the phone would give it. */
export function pngFile(color: Color, width = 400, height = 300) {
  const chunk = (type: string, content: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), content])
    const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
    length.writeUInt32BE(content.length)
    check.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, check])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  // 8 bits for each of the three colours.
  header.set([8, 2, 0, 0, 0], 8)
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Buffer.from(color))])
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array<Buffer>(height).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return { name: 'foto.png', mimeType: 'image/png', buffer }
}

/** What a camera hides in a photo: its model, the date, that it must be turned to the right and an invented location. */
function cameraData(): Buffer {
  const text = (value: string) => Buffer.from(`${value}\0`)
  const [model, date] = [text('Camara Inventada'), text('2026:12:24 10:00:00')]
  const entry = (tag: number, type: number, count: number, value: number | Buffer) => {
    const bytes = Buffer.alloc(12)
    bytes.writeUInt16BE(tag, 0)
    bytes.writeUInt16BE(type, 2)
    bytes.writeUInt32BE(count, 4)
    if (typeof value === 'number') bytes.writeUInt32BE(value, 8)
    else value.copy(bytes, 8)
    return bytes
  }
  const table = (...entries: Buffer[]) => Buffer.concat([Buffer.from([0, entries.length]), ...entries, Buffer.alloc(4)])
  // Header, first table, the texts, table of the location and its degrees.
  const texts = 8 + 2 + 4 * 12 + 4
  const location = texts + model.length + date.length
  const degrees = location + 2 + 2 * 12 + 4
  const latitude = Buffer.alloc(24)
  ;[40, 1, 24, 1, 36, 1].forEach((number, i) => latitude.writeUInt32BE(number, i * 4))
  const content = Buffer.concat([
    Buffer.from('Exif\0\0MM\0*\0\0\0\x08', 'latin1'),
    table(
      entry(0x0110, 2, model.length, texts),
      entry(0x0112, 3, 1, Buffer.from([0, 6])),
      entry(0x0132, 2, date.length, texts + model.length),
      entry(0x8825, 4, 1, location),
    ),
    model, date,
    table(entry(1, 2, 2, Buffer.from('N\0')), entry(2, 5, 3, degrees)),
    latitude,
  ])
  const mark = Buffer.from([0xff, 0xe1, 0, 0])
  mark.writeUInt16BE(content.length + 2, 2)
  return Buffer.concat([mark, content])
}

/** Photo taken with the phone upright: 400 x 300 turned, with a red corner that must be seen at the top right. */
export async function cameraFile(page: Page) {
  const jpeg = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 400
    canvas.height = 300
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Cannot draw')
    context.fillStyle = 'rgb(40, 70, 220)'
    context.fillRect(0, 0, 400, 300)
    context.fillStyle = 'rgb(220, 30, 30)'
    context.fillRect(0, 0, 200, 150)
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1]
  }), 'base64')
  return { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([jpeg.subarray(0, 2), cameraData(), jpeg.subarray(2)]) }
}

/** Size of the photo that an element shows, and the colour of a point of it given in parts of its sides. */
export async function readPhoto(image: Locator, x = 0.5, y = 0.5) {
  await expect(image).toHaveAttribute('src', /^blob:/)
  const read = await image.evaluate(async (element: HTMLImageElement, point) => {
    await element.decode()
    const canvas = document.createElement('canvas')
    canvas.width = element.naturalWidth
    canvas.height = element.naturalHeight
    const context = canvas.getContext('2d')
    context?.drawImage(element, 0, 0)
    const [red, green, blue] = context?.getImageData(
      Math.floor(canvas.width * point.x), Math.floor(canvas.height * point.y), 1, 1,
    ).data ?? []
    return { size: [canvas.width, canvas.height], color: [red, green, blue] }
  }, { x, y })
  const near = [RED, GREEN, BLUE].find((color) => color.every((value, i) => Math.abs(value - read.color[i]) < 12))
  return { size: read.size, color: near ?? read.color }
}

/** Invented photo to save directly: a landscape with these colours of the sky and the ground. */
export interface DrawnPhoto {
  id: string
  sky: string
  ground: string
}

export const SUNSET: DrawnPhoto = { id: 'sunset', sky: '#e8894a', ground: '#5b3a52' }
export const MEADOW: DrawnPhoto = { id: 'meadow', sky: '#9cc9e8', ground: '#4f8a4a' }

/** Saves photos in the database of the app that is open. The places that have them are saved apart. */
export async function savePhotosDirectly(page: Page, photos: DrawnPhoto[]): Promise<void> {
  await page.evaluate(async (drawn) => {
    const draw = async ({ sky, ground }: { sky: string; ground: string }, width: number, height: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Cannot draw')
      context.fillStyle = sky
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#fff3c4'
      context.beginPath()
      context.arc(width * 0.6, height * 0.35, height * 0.12, 0, 7)
      context.fill()
      context.fillStyle = ground
      context.fillRect(0, height * 0.6, width, height)
      const file = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.8) })
      return new Uint8Array(await (file ?? new Blob()).arrayBuffer())
    }
    const rows = await Promise.all(drawn.map(async (photo) => (
      { id: photo.id, image: await draw(photo, 800, 600), thumbnail: await draw(photo, 168, 168) }
    )))
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('rincones')
      request.onerror = () => { reject(new Error('The database did not open')) }
      request.onsuccess = () => {
        const transaction = request.result.transaction(['photos', 'thumbnails'], 'readwrite')
        for (const { id, image, thumbnail } of rows) {
          transaction.objectStore('photos').add({ id, bytes: image })
          transaction.objectStore('thumbnails').add({ id, bytes: thumbnail })
        }
        transaction.oncomplete = () => {
          request.result.close()
          resolve()
        }
      }
    })
  }, photos)
}
