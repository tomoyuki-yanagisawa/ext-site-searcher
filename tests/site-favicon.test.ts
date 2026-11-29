import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { siteFavicon } from '../utils/site-favicon';

it.each([
  ['https://WWW.GOOGLE.COM/search?q={query}', 'google'],
  ['https://www.google.co.jp/search?q={query}', 'google'],
  ['https://ja.wikipedia.org/w/index.php?search={query}', 'wikipedia'],
  ['https://github.com/search?q={query}', 'github'],
])('resolves a bundled favicon for %s', (template, name) => {
  const path = siteFavicon(template);
  expect(path).toBe(`favicons/${name}.png`);
  expect(existsSync(`public/${path}`)).toBe(true);
});

it.each([
  'https://example.com/?q={query}',
  'https://google.com.example.com/',
  'https://notwikipedia.org/',
  'https://google.com@example.com/',
  'ftp://github.com/',
  'not a URL',
])('does not assign a favicon to %s', (template) => {
  expect(siteFavicon(template)).toBeUndefined();
});
