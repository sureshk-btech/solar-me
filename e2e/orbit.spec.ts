import { expect, test } from '@playwright/test';

const PLANETS = [
  { id: 'sun', headline: 'Suresh Kumar' },
  { id: 'mercury', headline: 'Curiosity' },
  { id: 'venus', headline: 'Aesthetics & Taste' },
  { id: 'earth', headline: 'Home: Chennai, India' },
  { id: 'mars', headline: 'Experimenting with Intelligence' },
  { id: 'jupiter', headline: 'Building Digital Experiences' },
  { id: 'saturn', headline: 'Beyond the Code' },
  { id: 'neptune', headline: 'Connect With Me' },
  { id: 'pluto', headline: 'Be Like Pluto' },
];

test.describe('ORBIT — Interactive 3D Solar System Portfolio', () => {
  test('renders 3D canvas, skips intro, navigates every planet, supports browser history, and returns cleanly', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('/');

    // Skip intro cleanly
    const skipBtn = page.getByTestId('skip-intro-btn');
    await expect(skipBtn).toBeVisible();
    await skipBtn.click();

    // Verify 3D canvas or fallback is mounted and overview identity is visible
    await expect(page.locator('canvas, .webgl-fallback').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /SURESH KUMAR/i })).toBeVisible();

    // Visit every planet via the orbital navigation rail
    for (const planet of PLANETS) {
      await page.getByTestId(`nav-planet-${planet.id}`).click();
      await expect(page.getByTestId(`planet-content-${planet.id}`)).toBeVisible();
      await expect(page.getByRole('heading', { name: planet.headline })).toBeVisible();
      await expect(page.getByTestId('active-breadcrumb')).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`#/${planet.id}$`));
    }

    // Browser Back should return from Pluto to Neptune
    await page.goBack();
    await expect(page.getByTestId('planet-content-neptune')).toBeVisible();

    // Escape returns to solar system overview
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('planet-content-neptune')).toBeHidden();
    await expect(page.getByRole('heading', { name: /SURESH KUMAR/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('validates contact form on Neptune and communicates with /api/contact', async ({ page }) => {
    await page.goto('/#/neptune');
    await expect(page.getByTestId('contact-form')).toBeVisible();

    // Empty submit shows inline validation messages
    await page.getByTestId('contact-submit-btn').click();
    await expect(page.getByText(/at least 2 characters for your name/i)).toBeVisible();
    await expect(page.getByText(/enter your email address/i)).toBeVisible();

    // Fill valid values and submit — server responds cleanly (200 if .env configured, 503 otherwise)
    await page.getByLabel('Name').fill('Playwright Explorer');
    await page.getByLabel('Email').fill('explorer@orbit.test');
    await page.getByLabel('Subject').fill('Orbital test signal');
    await page
      .getByLabel('Message')
      .fill('Verifying the Neptune contact form and backend API integration.');

    const responsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/contact') && res.request().method() === 'POST',
    );
    await page.getByTestId('contact-submit-btn').click();
    const res = await responsePromise;
    expect([200, 503]).toContain(res.status());
  });

  test('respects prefers-reduced-motion by skipping intro immediately', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await expect(page.getByTestId('skip-intro-btn')).toHaveCount(0);
    await expect(page.getByTestId('orbital-navigation')).toBeVisible();
  });

  test('renders mobile layout cleanly without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/saturn');

    await expect(page.getByTestId('planet-content-saturn')).toBeVisible();
    await expect(page.getByTestId('orbital-navigation')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
