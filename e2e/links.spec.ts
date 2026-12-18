import { expect, test, type Page } from '@playwright/test';

/** Key entry pages — expand when new public surfaces ship.
 *  Skip flyer.html — gitignored (local print only).
 *  Skip meetings/ — gitignored leavebehinds (not part of marketing smoke).
 */
const SEED_PATHS = [
  '/',
  '/about.html',
  '/404.html',
  '/apps.html',
  '/free.html',
  '/parent-communication-app.html',
  '/daycare-software-canada.html',
  '/childcare-software-canada.html',
  '/free-daycare-software.html',
  '/daycare-attendance-software.html',
  '/compare.html',
  '/start.html',
];

const SKIP_HREF =
  /^(#|mailto:|tel:|javascript:|data:|https?:)/i;

async function collectSameOriginHrefs(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out = new Set<string>();
    for (const el of document.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      const href = el.getAttribute('href')?.trim() || '';
      if (!href) continue;
      out.add(href);
    }
    return [...out];
  });
}

function toPath(href: string, base: string): string | null {
  if (SKIP_HREF.test(href)) return null;
  try {
    const url = new URL(href, base);
    if (url.origin !== new URL(base).origin) return null;
    // Drop query/hash for static file check; keep pathname
    return url.pathname || '/';
  } catch {
    return null;
  }
}

test.describe('Marketing site link smoke', () => {
  test('homepage offers Admin store downloads before the Get Admin hop', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const heroStores = page.locator('.hero-stage .hero-stores a.store-badge');
    await expect(heroStores).toHaveCount(2);
    await expect(heroStores.nth(0)).toHaveAttribute('href', /apps\.apple\.com\/.*dailydotkids-admin/);
    await expect(heroStores.nth(1)).toHaveAttribute('href', /play\.google\.com\/store\/apps\/details\?id=com\.anthor\.dailydot\.admin/);
    const firstStore = await heroStores.first().evaluate((el) => el.getBoundingClientRect().top);
    const getAdmin = page.locator('.hero-stage a.btn-primary.hero-start-btn');
    const getAdminTop = await getAdmin.evaluate((el) => el.getBoundingClientRect().top);
    expect(firstStore, 'store badges should sit above Get Admin on the homepage').toBeLessThan(getAdminTop);
  });

  test('primary Get Admin buttons resolve to the Admin app page', async ({ page }) => {
    for (const seed of ['/', '/free.html', '/compare.html', '/compare-brightwheel.html']) {
      await page.goto(seed, { waitUntil: 'domcontentloaded' });
      const hrefs = await page.$$eval('a.btn-primary', (nodes) =>
        nodes
          .filter((n) => /get (the )?admin/i.test(n.textContent || ''))
          .map((n) => n.getAttribute('href') || ''),
      );
      expect(hrefs.length, `expected Get Admin CTA on ${seed}`).toBeGreaterThan(0);
      for (const href of hrefs) {
        expect(href, `${seed} Get Admin → ${href}`).toMatch(/apps\.html(#admin-app)?/);
      }
    }
  });

  test('seed pages load and same-origin hrefs are not 404', async ({ page, request, baseURL }) => {
    expect(baseURL).toBeTruthy();
    const broken: string[] = [];
    const checked = new Set<string>();

    for (const seed of SEED_PATHS) {
      const res = await page.goto(seed, { waitUntil: 'domcontentloaded' });
      const status = res?.status() ?? 0;
      if (status >= 400) {
        broken.push(`${seed} (seed page status ${status})`);
        continue;
      }

      const pageUrl = page.url();
      const hrefs = await collectSameOriginHrefs(page);
      for (const href of hrefs) {
        // Resolve relative to the current page (not the site root).
        const path = toPath(href, pageUrl);
        if (!path) continue;
        // Vite SPA source — not a published route
        if (path.includes('/src/') && path.endsWith('.tsx')) continue;
        // Local-only / gitignored surfaces
        if (path.startsWith('/meetings/')) continue;
        if (path.endsWith('/flyer.html') || path === '/flyer.html') continue;
        if (checked.has(path)) continue;
        checked.add(path);

        const probe = await request.get(path);
        if (probe.status() >= 400) {
          broken.push(`${seed} → ${href} (GET ${path} → ${probe.status()})`);
        }
      }
    }

    expect(broken, broken.join('\n')).toEqual([]);
  });

  test('homepage links Admin web and plays the parent-day demo', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('a[href="admin/"]').first()).toBeVisible();
    const video = page.locator('#demo video');
    await expect(video).toBeVisible();
    await expect(video.locator('source')).toHaveAttribute('src', 'videos/parent-sees-the-day.mp4');
  });

  test('trust copy: Free licensing and email invites, not Paid gates or invite codes', async ({ page }) => {
    const pages = [
      '/',
      '/apps.html',
      '/faq.html',
      '/product.html',
      '/free.html',
      '/parent-communication-app.html',
      '/daycare-software-canada.html',
      '/daycare-software-british-columbia.html',
      '/daycare-software-quebec.html',
      '/licensing-visit-prep.html',
      '/signup.html',
      '/free-daycare-software.html',
      '/terms.html',
      '/compliance.html',
    ];
    for (const path of pages) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const body = await page.locator('body').innerText();
      expect(body, `${path} still markets Paid licensing`).not.toMatch(/Paid-plan licensing|On Paid/i);
      expect(body, `${path} still markets invitation codes`).not.toMatch(/invitation code|secure codes|join with a code/i);
      expect(body, `${path} still markets Paid capacity`).not.toMatch(/Paid capacity/i);
      expect(body, `${path} still uses leftover capacity CTA`).not.toMatch(/capacity is clear upfront/i);
      expect(body, `${path} still implies billing after a pilot`).not.toMatch(/before billing starts/i);
      expect(body, `${path} still caps Free parent accounts`).not.toMatch(/up to 16 parent/i);
      expect(body, `${path} still uses leftover See limits`).not.toMatch(/See limits/i);
      expect(body, `${path} still implies a second plan`).not.toMatch(/Free \(everyone\)/i);
      expect(body, `${path} still requires clock-in before logging`).not.toMatch(
        /clock in(?: and out)? before logging/i,
      );
    }
  });

  test('product clock-in copy matches Teacher logging without a time clock', async ({ page }) => {
    await page.goto('/product.html', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Clock in / out' }).click();
    const detail = page.locator('#teachers [data-feature-detail]:not([hidden])');
    await expect(detail).toContainText(/does not require clock-in first/i);
    await expect(detail).not.toContainText(/clock in before logging/i);
  });
});
