import LZString from 'lz-string';
import type { DesignSpec } from './types.ts';
import { upgradeSpec } from './upgrade.ts';
import { isDesignSpec } from './validate.ts';

const PREFIX = '#s=';

export function encodeShare(spec: DesignSpec): string {
  return PREFIX + LZString.compressToEncodedURIComponent(JSON.stringify(spec));
}

export function decodeShare(hash: string): DesignSpec | null {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    const json = LZString.decompressFromEncodedURIComponent(hash.slice(PREFIX.length));
    if (!json) return null;
    const parsed: unknown = upgradeSpec(JSON.parse(json));
    return isDesignSpec(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function shareUrl(spec: DesignSpec, loc: Pick<Location, 'origin' | 'pathname'> = window.location): string {
  return `${loc.origin}${loc.pathname}${encodeShare(spec)}`;
}
