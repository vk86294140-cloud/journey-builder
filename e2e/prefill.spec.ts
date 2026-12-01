import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const graphRoute = '**/api/v1/*/actions/blueprints/*/graph'

async function openForm(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Journey forms' }).getByRole('button', {
    name, exact: true,
  }).click()
  await expect(page.getByRole('heading', { name: `${name} prefill` })).toBeVisible()
}

test('uses the real mock graph to add, replace and clear independent mappings', async ({ page }) => {
  const responsePromise = page.waitForResponse(response =>
    response.url().includes('/actions/blueprints/') && response.url().endsWith('/graph'))
  await page.goto('/')
  const response = await responsePromise
  expect(response.status()).toBe(200)
  expect(new URL(response.url()).port).toBe('3000')
  await expect(page.getByRole('navigation', { name: 'Journey forms' }).getByRole('button')).toHaveCount(6)
  await openForm(page, 'Form F')
  const trigger = page.getByRole('button', { name: 'Choose source for Email', exact: true })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Prefill Email', exact: true })
  const select = dialog.getByRole('combobox', { name: 'Data source' })
  await expect(dialog.getByRole('button', { name: 'Apply source' })).toBeDisabled()
  const emailOptions = (group: string) =>
    select.locator(`optgroup[label="${group}"] option`).filter({ hasText: /→ Email$/ })
  await expect(emailOptions('Direct dependencies')).toHaveText(['Form D → Email', 'Form E → Email'])
  await expect(emailOptions('Transitive dependencies')).toHaveText([
    'Form A → Email', 'Form B → Email', 'Form C → Email',
  ])
  await expect(select.locator('optgroup[label="Global data"] option')).toHaveCount(2)

  await select.selectOption({ label: 'Form A → Email' })
  await dialog.getByRole('button', { name: 'Apply source' }).click()
  await expect(page.getByText('Form A → Email', { exact: true })).toBeVisible()
  const change = page.getByRole('button', { name: 'Change source for Email', exact: true })
  await expect(change).toBeFocused()

  await openForm(page, 'Form D')
  await expect(page.getByText('Form A → Email', { exact: true })).toHaveCount(0)
  await trigger.click()
  await select.selectOption({ label: 'Form B → Email' })
  await dialog.getByRole('button', { name: 'Apply source' }).click()
  await expect(page.getByText('Form B → Email', { exact: true })).toBeVisible()
  await openForm(page, 'Form F')
  await expect(page.getByText('Form A → Email', { exact: true })).toBeVisible()
  await change.click()
  await select.selectOption({ label: 'Organization → Display name' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText('Form A → Email', { exact: true })).toBeVisible()
  await change.click()
  await select.selectOption({ label: 'Organization → Display name' })
  await dialog.getByRole('button', { name: 'Apply source' }).click()
  await expect(page.getByText('Organization → Display name', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear source for Email', exact: true }).click()
  await expect(trigger).toBeFocused()
  await expect(page.getByText('Organization → Display name', { exact: true })).toHaveCount(0)
  await openForm(page, 'Form D')
  await expect(page.getByText('Form B → Email', { exact: true })).toBeVisible()
})

test('cancel and Escape discard drafts and return focus to the field', async ({ page }) => {
  await page.goto('/')
  await openForm(page, 'Form A')
  const trigger = page.getByRole('button', { name: 'Choose source for Email', exact: true })
  const dialog = page.getByRole('dialog')
  const select = dialog.getByRole('combobox')
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('searchbox', { name: 'Filter sources' })).toBeFocused()
  await expect(select.locator('optgroup')).toHaveCount(1)
  await select.selectOption({ label: 'Organization → Display name' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(select).toHaveValue('')
  await select.selectOption({ label: 'Journey → Reference number' })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(page.getByText('Journey → Reference number', { exact: true })).toHaveCount(0)
})

test('searches source names and fields without committing a draft', async ({ page }) => {
  await page.goto('/')
  await openForm(page, 'Form F')
  await page.getByRole('button', { name: 'Choose source for Email', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const search = dialog.getByRole('searchbox', { name: 'Filter sources' })
  const select = dialog.getByRole('combobox', { name: 'Data source' })
  const apply = dialog.getByRole('button', { name: 'Apply source' })

  await search.fill('  FORM A email ')
  await expect(select.locator('optgroup option')).toHaveText(['Form A → Email'])
  await select.selectOption({ label: 'Form A → Email' })
  await search.press('Enter')
  await expect(dialog).toBeVisible()
  await search.fill('no matching field')
  await expect(dialog.getByRole('status')).toHaveText('No sources match that filter.')
  await expect(select).toBeDisabled()
  await expect(apply).toBeDisabled()
  await search.clear()
  await expect(select.locator('option:checked')).toHaveText('Form A → Email')
  await apply.click()
  await expect(page.getByText('Form A → Email', { exact: true })).toBeVisible()
})

test('keeps an applied mapping across reload and persists clearing it', async ({ page }) => {
  await page.goto('/')
  await openForm(page, 'Form D')
  const choose = page.getByRole('button', { name: 'Choose source for Email', exact: true })
  await choose.click()
  await page.getByRole('combobox', { name: 'Data source' }).selectOption({ label: 'Form A → Email' })
  await page.getByRole('button', { name: 'Apply source' }).click()
  await expect(page.getByText('Form A → Email', { exact: true })).toBeVisible()
  await page.reload()
  await openForm(page, 'Form D')
  await expect(page.getByText('Form A → Email', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear source for Email', exact: true }).click()
  await expect(choose).toBeVisible()
  await page.reload()
  await openForm(page, 'Form D')
  await expect(choose).toBeVisible()
})

test('can recover from an API error using Retry', async ({ page }) => {
  await page.route(graphRoute, route => route.fulfill({
    status: 503,
    json: { error: 'Unavailable' },
    headers: { 'Access-Control-Allow-Origin': '*' },
  }), { times: 1 })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('HTTP 503')
  await page.getByRole('button', { name: 'Try again' }).click()
  await openForm(page, 'Form B')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('shows a useful error for malformed graph data', async ({ page }) => {
  await page.route(graphRoute, route => route.fulfill({
    status: 200,
    json: { nodes: 'invalid' },
    headers: { 'Access-Control-Allow-Origin': '*' },
  }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('invalid graph data')
})

test('works in a narrow viewport without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await openForm(page, 'Form F')
  await expect(page.getByText('Dynamic checkbox group', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Choose source for Email', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeInViewport()
  await expect(dialog.getByRole('button', { name: 'Apply source' })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

test('reports an empty journey', async ({ page }) => {
  await page.route(graphRoute, route => route.fulfill({
    json: { name: 'Empty journey', forms: [], nodes: [], edges: [] },
    headers: { 'Access-Control-Allow-Origin': '*' },
  }))
  await page.goto('/')
  await expect(page.getByText('This journey has no forms.')).toBeVisible()
})
