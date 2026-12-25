import { expect, type Page } from '@playwright/test'

/** Pastes a text in a box as the user does, through the real clipboard, which is filled from the box of the name. */
export async function paste(page: Page, label: string, text: string): Promise<void> {
  const name = page.getByLabel('Nombre', { exact: true })
  const before = await name.inputValue()
  await name.fill(text)
  await name.press('ControlOrMeta+a')
  await name.press('ControlOrMeta+x')
  await expect(name).toHaveValue('')
  await name.fill(before)
  await page.getByLabel(label, { exact: true }).press('ControlOrMeta+v')
}
