import type { Bytes } from '../../src/domain/photo'

/** Gives addresses to the photos, which jsdom does not do. The address of each one says which it is. */
export function fakePhotoUrls() {
  const shown = new Map<Blob, string>()
  const released: string[] = []
  let created = 0
  URL.createObjectURL = (file) => {
    created += 1
    const url = `blob:${String(created)}`
    shown.set(file as Blob, url)
    return url
  }
  URL.revokeObjectURL = (url) => { released.push(url) }

  /** Reads what is behind an address, or nothing if it was released. */
  const contentOf = async (url: string | null): Promise<number[] | undefined> => {
    const [file] = [...shown].find(([, address]) => address === url) ?? []
    return file && !released.includes(String(url)) ? [...new Uint8Array(await file.arrayBuffer())] : undefined
  }
  /** Whether an image shows these bytes. */
  const shows = async (image: Element | null, bytes: Bytes) =>
    (await contentOf(image?.getAttribute('src') ?? null))?.join() === bytes.join()

  return {
    shows,
    released,
    restore: () => {
      Reflect.deleteProperty(URL, 'createObjectURL')
      Reflect.deleteProperty(URL, 'revokeObjectURL')
    },
  }
}
