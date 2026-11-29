export function siteFavicon(template: string): string | undefined {
  let url: URL;
  try {
    url = new URL(template);
  } catch {
    return;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;

  const host = url.hostname.replace(/^www\./, '');
  if (host === 'google.com' || host === 'google.co.jp') return 'favicons/google.png';
  if (host === 'wikipedia.org' || host.endsWith('.wikipedia.org')) return 'favicons/wikipedia.png';
  if (host === 'github.com') return 'favicons/github.png';
}
