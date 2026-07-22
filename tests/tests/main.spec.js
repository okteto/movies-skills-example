import { test, expect } from '@playwright/test';

test('environment variables are set', async () => {
  expect(process.env.OKTETO_NAMESPACE).toBeDefined();
  expect(process.env.OKTETO_DOMAIN).toBeDefined();
  expect(process.env.OKTETO_NAMESPACE).not.toBe('');
  expect(process.env.OKTETO_DOMAIN).not.toBe('');
});


test('movies has title', async ({ page }) => {
  await page.goto(`https://movies-${process.env.OKTETO_NAMESPACE}.${process.env.OKTETO_DOMAIN}`);

  // The page title
  await expect(page).toHaveTitle('Movies');
});

test('catalog is sorted by rating, highest first', async ({ request }) => {
    const apiUrl = `https://movies-${process.env.OKTETO_NAMESPACE}.${process.env.OKTETO_DOMAIN}/catalog`;
    const response = await request.get(apiUrl);
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.length).toBe(6);

    // PROD-504: movies are returned sorted by vote_average descending.
    const expectedTitles = [
    'Cloud Atlas',
    'Kube',
    'Aliens',
    'The Finalizer',
    'Moby Dock',
    'Crash Loop Backoff'
  ];

  const actualTitles = data.map(item => item.original_title);
  expect(actualTitles).toEqual(expectedTitles);

  // Ratings must be in non-increasing order regardless of the exact titles.
  const ratings = data.map(item => item.vote_average);
  const sortedDesc = [...ratings].sort((a, b) => b - a);
  expect(ratings).toEqual(sortedDesc);
});