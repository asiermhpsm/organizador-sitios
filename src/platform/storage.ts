/** Asks the browser not to delete the saved data to free space. It never fails. */
export async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage.persist()
  } catch {
    // Not supported or denied: the data is saved anyway.
  }
}
