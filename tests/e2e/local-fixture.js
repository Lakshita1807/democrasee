import { test as base, expect } from '@playwright/test';

// Exercise the application UI without external Firebase, analytics, CDN or AI requests.
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const target = new URL(baseURL).origin;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== target) return route.abort();
      if (url.pathname === '/chat-endpoint') {
        return route.fulfill({
          json: { candidates: [{ content: { parts: [{ text: 'Synthetic election guidance for testing.' }] } }] }
        });
      }
      return route.continue();
    });
    await page.addInitScript(() => {
      window.lucide = { createIcons() {} };
      const auth = {
        currentUser: null,
        signInAnonymously: async () => ({}),
        onAuthStateChanged(callback) { callback(null); return () => {}; }
      };
      window.firebase = {
        apps: [],
        initializeApp() { this.apps.push({}); },
        firestore() { return {}; },
        auth() { return auth; }
      };
    });
    await use(page);
  }
});

export { expect };
