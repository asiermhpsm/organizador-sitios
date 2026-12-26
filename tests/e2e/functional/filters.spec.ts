import { expect, test, type Page } from '../test'
import { openWith } from '../openWith'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const choose = (page: Page, title: string, option: string) =>
  page.getByRole('group', { name: title }).getByRole('button', { name: option, exact: true }).tap()
const names = (page: Page) => page.getByRole('listitem').locator('strong')

const PLACES = [
  { name: 'Bar Uno', categoryId: 'bar', price: 1, visited: true },
  { name: 'Café Dos', categoryId: 'cafe', price: 2, rating: 5, tags: ['tranquilo'] },
  { name: 'Café Tres', categoryId: 'cafe' },
  { name: 'Feria de invierno', categoryId: 'event', dates: { start: '2020-12-01', end: '2021-01-06', yearly: true } },
  { name: 'Senda', categoryId: 'route', routeKm: 8, routeDifficulty: 'easy' },
]

test('combines filters, and the counter agrees with the list', async ({ page }) => {
  await openWith(page, PLACES)
  await button(page, 'Categoría').tap()
  await choose(page, 'Categoría', 'Bar')
  await choose(page, 'Categoría', 'Café')
  await choose(page, 'Precio', '€€')
  await button(page, 'Ver 1 sitio y 1 sin dato').tap()

  await expect(names(page)).toHaveText(['Café Dos', 'Café Tres'])
  await expect(page.getByRole('heading', { name: 'Sin dato para estos filtros' })).toBeVisible()
  await button(page, 'Sorpréndeme').tap()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Dos')
  await button(page, 'Sitios').tap()

  await button(page, 'Filtros (3)').tap()
  await button(page, 'Limpiar').tap()
  await button(page, 'Ver 5 sitios').tap()
  await button(page, 'Pendientes').tap()
  await expect(names(page)).toHaveText(['Café Dos', 'Café Tres', 'Feria de invierno', 'Senda'])
})

for (const [day, expected] of [['2026-12-22', 5], ['2027-01-07', 4]] as const) {
  test(`knows what is available on ${day}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${day}T12:00:00`))
    await openWith(page, PLACES)
    await button(page, 'Filtros').tap()

    await choose(page, 'Fechas', 'Disponible ahora')

    await expect(button(page, `Ver ${String(expected)} sitios`)).toBeVisible()
  })
}

test('the filters fit the screen, with their buttons always in sight', async ({ page }) => {
  await openWith(page, [...PLACES, { name: 'Otro', cuisine: 'Cocina larguísima'.repeat(6), tags: ['etiqueta'.repeat(12)] }])
  const overflow = () => page.evaluate(() => [...document.querySelectorAll('main, main > *, html')]
    .reduce((sum, box) => sum + Math.max(0, box.scrollWidth - box.clientWidth), 0))
  await button(page, 'Pendientes').tap()
  await expect(button(page, 'Filtros (1)')).toBeInViewport({ ratio: 1 })
  expect(await overflow()).toBe(0)
  // The quick buttons share one line.
  const tops = await page.locator('.quick-filters button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))
  expect(new Set(tops).size).toBe(1)

  await button(page, 'Filtros (1)').tap()
  await page.getByRole('group', { name: 'Etiquetas' }).scrollIntoViewIfNeeded()

  expect(await overflow()).toBe(0)
  for (const name of ['Limpiar', 'Cerrar', 'Ver 5 sitios']) {
    await expect(button(page, name)).toBeInViewport({ ratio: 1 })
  }
})

test('filters 1,000 places without delay', { tag: '@speed' }, async ({ page }) => {
  await openWith(page, Array.from({ length: 1000 }, (_, i) => ({
    name: `Sitio ${String(i)}`, visited: i % 10 > 0, price: (i % 4) + 1, tags: [`etiqueta ${String(i % 50)}`],
  })))
  await expect(names(page)).toHaveCount(1000)

  // Time from pressing until the screen is painted again.
  const elapsed = await button(page, 'Pendientes').evaluate(async (element: HTMLElement) => {
    const start = performance.now()
    element.click()
    await new Promise((resolve) => { requestAnimationFrame(() => { setTimeout(resolve) }) })
    return performance.now() - start
  })
  test.info().annotations.push({ type: 'filter time', description: `${String(Math.round(elapsed))} ms` })

  await expect(names(page)).toHaveCount(100)
  expect(elapsed).toBeLessThan(1000)
})

test('a category leaves only its tags, and going back to all of them brings the rest', async ({ page }) => {
  await openWith(page, [
    { name: 'Bar Uno', categoryId: 'bar', tags: ['cerveza'] },
    { name: 'Ramen', categoryId: 'restaurant', cuisine: 'Japonesa', tags: ['picante'] },
  ])
  const tags = page.getByRole('group', { name: 'Etiquetas' }).getByRole('button')
  await button(page, 'Filtros').tap()
  await expect(tags).toHaveText(['cerveza', 'picante'])

  await choose(page, 'Categoría', 'Bar')
  await expect(tags).toHaveText(['cerveza'])
  await expect(page.getByRole('group', { name: 'Tipo de cocina' })).toBeHidden()
  await choose(page, 'Etiquetas', 'cerveza')
  await button(page, 'Ver 1 sitio').tap()
  await expect(names(page)).toHaveText(['Bar Uno'])

  await button(page, 'Filtros (2)').tap()
  await button(page, 'Limpiar').tap()
  await expect(tags).toHaveText(['cerveza', 'picante'])
})
