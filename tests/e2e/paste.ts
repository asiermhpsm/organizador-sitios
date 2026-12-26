import type { Page } from '@playwright/test'

/**
 * Pastes a text in a box, as the menu of the phone does. It does not go through the clipboard of the computer, which
 * other programs also use.
 */
export async function paste(page: Page, label: string, text: string): Promise<void> {
  const box = page.getByLabel(label, { exact: true })
  await box.focus()
  const isAllowed = await box.evaluate((element, copied) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', copied)
    return element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  }, text)
  // Unless the app does something else with it, the browser writes it.
  if (isAllowed) await page.keyboard.insertText(text)
}
