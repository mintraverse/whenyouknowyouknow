// @ts-check
import { defineConfig } from 'astro/config';

// GitHub Pages project site: https://mintraverse.github.io/whenyouknowyouknow
// Repo: mintraverse/whenyouknowyouknow (public). Pages source = GitHub Actions.
export default defineConfig({
  site: 'https://mintraverse.github.io',
  base: '/whenyouknowyouknow',
  trailingSlash: 'ignore',
  build: {
    inlineStylesheets: 'auto',
  },
});
