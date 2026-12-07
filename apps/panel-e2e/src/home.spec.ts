import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('la home muestra la marca y no tiene violaciones de accesibilidad', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('La Estrella Mística · Panel');

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});
