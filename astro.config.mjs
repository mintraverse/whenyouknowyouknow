// @ts-check
import { defineConfig } from 'astro/config';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/**
 * Astro always writes <!DOCTYPE html> first. The page's opening comment
 * (index.astro, right above <!doctype html>) belongs above it, so after
 * the build move that comment to line 1 of index.html.
 */
const noteFirst = {
  name: 'note-first',
  hooks: {
    /** @param {{ dir: URL }} opts */
    'astro:build:done': async ({ dir }) => {
      const file = fileURLToPath(new URL('index.html', dir));
      const html = await readFile(file, 'utf8');
      const moved = html.replace(/^<!DOCTYPE html>(<!--[\s\S]*?-->)/i, '$1\n<!DOCTYPE html>\n');
      if (moved === html) throw new Error('note-first: opening comment not found after <!DOCTYPE html>');
      await writeFile(file, moved);
    },
  },
};

// GitHub Pages project site: https://mintraverse.github.io/whenyouknowyouknow
// Repo: mintraverse/whenyouknowyouknow (public). Pages source = GitHub Actions.
export default defineConfig({
  site: 'https://mintraverse.github.io',
  base: '/whenyouknowyouknow',
  trailingSlash: 'ignore',
  build: {
    inlineStylesheets: 'auto',
  },
  integrations: [noteFirst],
});
