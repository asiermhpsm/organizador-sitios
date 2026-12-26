/**
 * Lets the user send a text: with the share menu of the phone or, without it, by copying it.
 * It must be called directly when a button is pressed, or the browser refuses.
 */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (!('share' in navigator)) {
    await (navigator as Navigator).clipboard.writeText(text)
    return 'copied'
  }
  try {
    await navigator.share({ text })
    return 'shared'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    throw error
  }
}
