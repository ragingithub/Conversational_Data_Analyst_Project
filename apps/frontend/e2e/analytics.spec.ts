import { test, expect } from '@playwright/test';

test.describe('Conversational Data Analyst E2E', () => {
  test('asks a banking question, renders chart & table, and supports follow-up filtering', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: /ask questions about your banking data/i }),
    ).toBeVisible();

    // Click primary suggested question
    await page
      .getByRole('button', {
        name: /show monthly onboarding applications by customer segment/i,
      })
      .click();

    // Wait for assistant analytical response container
    await expect(page.getByText('Onboarding Analytics')).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByRole('button', { name: 'Copy Response' })).toBeVisible();

    // Switch to table view and verify export button
    await page.getByRole('button', { name: /^table$/i }).click();
    await expect(page.getByRole('button', { name: /export csv/i })).toBeVisible();

    // Follow-up question via input
    const input = page.getByLabel(/natural-language banking analytics question/i);
    await input.fill('Only show SME.');
    await page.getByRole('button', { name: /send question/i }).click();

    await expect(page.getByText('Follow-up context')).toBeVisible({
      timeout: 15000,
    });
  });
});
