/** Getting DESIGN.md text from a URL: GitHub page links are rewritten to raw content. */

export type FetchErrorKind = 'invalid-url' | 'http' | 'network' | 'empty';
export type FetchResult = { ok: true; text: string; url: string } | { ok: false; kind: FetchErrorKind; status?: number };

export function toRawUrl(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const parts = u.pathname.split('/').filter(Boolean);
  if (u.hostname === 'github.com' || u.hostname === 'www.github.com') {
    // /owner/repo/blob/ref/path  or  /owner/repo/raw/ref/path
    if (parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
      return `https://raw.githubusercontent.com/${parts[0]}/${parts[1]}/${parts.slice(3).join('/')}`;
    }
    return u.toString();
  }
  if (u.hostname === 'gist.github.com') {
    // /user/id  ->  gist.githubusercontent.com/user/id/raw
    if (parts.length >= 2 && parts[2] !== 'raw') return `https://gist.githubusercontent.com/${parts[0]}/${parts[1]}/raw`;
    return u.toString();
  }
  return u.toString();
}

export async function fetchDesignMd(input: string, fetcher: typeof fetch = fetch): Promise<FetchResult> {
  const url = toRawUrl(input);
  if (!url) return { ok: false, kind: 'invalid-url' };
  let res: Response;
  try {
    res = await fetcher(url, { headers: { Accept: 'text/plain, text/markdown, */*' } });
  } catch {
    // Browsers report CORS refusals and offline states the same way.
    return { ok: false, kind: 'network' };
  }
  if (!res.ok) return { ok: false, kind: 'http', status: res.status };
  const text = await res.text();
  if (!text.trim()) return { ok: false, kind: 'empty' };
  return { ok: true, text, url };
}
