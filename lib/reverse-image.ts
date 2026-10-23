/**
 * Reverse image search links: each engine accepts a public image URL in its query string.
 */

export function validateImageUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (!value) return { ok: false, error: 'Paste the address (URL) of an image' };
  if (value.startsWith('data:') || value.startsWith('blob:')) {
    return { ok: false, error: 'This is an image stored in your browser, not a web address. Search engines need a public link (starting with https://).' };
  }
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return { ok: false, error: 'This is not a valid web address' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, error: 'Use an http:// or https:// address' };
  if (!url.hostname.includes('.') || /^(localhost|127\.|10\.|192\.168\.)/.test(url.hostname)) {
    return { ok: false, error: 'Search engines can only fetch images on the public internet - this address is private or local' };
  }
  return { ok: true, url: url.toString() };
}

export function reverseSearchLinks(imageUrl: string) {
  const u = encodeURIComponent(imageUrl);
  return [
    { name: 'Google Lens', bestFor: 'Products, places, text and visually similar images', href: `https://lens.google.com/uploadbyurl?url=${u}` },
    { name: 'Bing Visual Search', bestFor: 'Similar images and shopping results', href: `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${u}` },
    { name: 'Yandex Images', bestFor: 'Faces, places and finding other sizes of the same photo', href: `https://yandex.com/images/search?rpt=imageview&url=${u}` },
    { name: 'TinEye', bestFor: 'Exact copies and where an image first appeared', href: `https://tineye.com/search?url=${u}` },
  ];
}
