import { test, expect } from '@playwright/test'

test('abre o painel diretamente sem exigir login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('link', { name: /JobHunter AI/ }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Visão geral' })).toBeVisible()
})
