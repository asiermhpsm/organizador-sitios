/**
 * Lets the user keep a file: with the share menu of the phone or, without it, as a download.
 * It must be called directly when a button is pressed, or the browser refuses to share.
 * Returns false if the user closes the menu.
 */
export async function saveFile(file: File): Promise<boolean> {
  const data = { files: [file] }
  if ('canShare' in navigator && navigator.canShare(data)) {
    try {
      await navigator.share(data)
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
      throw error
    }
  }

  const link = document.createElement('a')
  // The address is not released, because the browser may still be reading it.
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  return true
}
