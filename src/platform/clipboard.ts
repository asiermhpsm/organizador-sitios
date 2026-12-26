/** Returns the text that the user has copied. Undefined if the phone does not let read it, or the user does not. */
export async function readCopiedText(): Promise<string | undefined> {
  try {
    return (await navigator.clipboard.readText()).trim()
  } catch {
    return undefined
  }
}
