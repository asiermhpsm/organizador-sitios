import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const colorScheme of ['light', 'dark'] as const) {
  for (const name of ['Sitios', 'Ideas', 'Ajustes']) {
    test(`${name} has no accessibility problems in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.goto('./')
      await page.getByRole('button', { name }).tap()
      await expect(page.locator('body')).toHaveCSS(
        'background-color',
        colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)',
      )

      const { violations } = await new AxeBuilder({ page }).analyze()

      expect(violations).toEqual([])
    })
  }
}
