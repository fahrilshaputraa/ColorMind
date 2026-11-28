import { describe, expect, it } from 'vitest';
import { requiredFor } from './audit.ts';
import { decodeRoles, encodeRoles, rolesFromClasses, rolesFromStyle } from './roles.ts';

describe('role annotations', () => {
  it('reads roles from template classes, not from computed colours', () => {
    expect(rolesFromClasses('pv-card elev-md p-5')).toMatchObject({ bg: 'surface', border: 'divider', radius: 'card', shadow: 'md' });
    expect(rolesFromClasses('bg-primary text-on-primary rounded-button font-heading text-lg')).toEqual({ bg: 'primary', text: 'on-primary', radius: 'button', font: 'heading', size: 'lg' });
    expect(rolesFromClasses('pv-btn pv-btn-secondary')).toMatchObject({ bg: 'surface', text: 'text', border: 'border', radius: 'button' });
    expect(rolesFromClasses('border-b border-divider bg-canvas')).toMatchObject({ border: 'divider', bg: 'canvas' });
  });

  it('treats translucent backgrounds and variants as unknown or ignored', () => {
    expect(rolesFromClasses('bg-canvas/90').bg).toBe('unknown');
    expect(rolesFromClasses('md:bg-primary hover:text-text').bg).toBeUndefined();
    expect(rolesFromStyle('background: oklch(0.5 0.1 20);').bg).toBe('unknown');
    expect(rolesFromStyle('background: var(--color-accent); color: var(--color-on-accent)')).toEqual({ bg: 'accent', text: 'on-accent' });
  });

  it('round-trips through data-roles', () => {
    const r = { bg: 'surface', text: 'text-muted', radius: 'card' } as const;
    expect(decodeRoles(encodeRoles(r))).toEqual(r);
  });

  it('knows the contrast each pair needs', () => {
    expect(requiredFor('text', 'canvas')).toBe(7);
    expect(requiredFor('text-muted', 'surface')).toBe(4.5);
    expect(requiredFor('text-muted', 'surface-alt')).toBe(4.5);
    expect(requiredFor('text-subtle', 'canvas')).toBe(3);
    expect(requiredFor('on-primary', 'primary')).toBe(4.5);
    expect(requiredFor('primary', 'surface')).toBe(3);
    expect(requiredFor('border', 'canvas')).toBe(3);
  });
});
