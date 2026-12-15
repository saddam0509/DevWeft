// Brand lockup (website-v2-story task 1.2; DESIGN §02/§04, R-H20):
// the cropped woven-D icon plus the live two-tone wordmark. "Dev"
// renders solid ink, "Weft" in the theme-tuned gradient
// (--wordmark-weft-* tokens; forced-colors/print fall back in
// styles.css). The icon files are byte-identical copies of the
// @devweft/web R-H20 crops — never recoloured here; CSS only sizes
// them. Mirrors packages/web/src/brand.ts.
import { createElement, type ReactElement } from 'react';

const h = createElement;

/** Cropped icon in the header (28px) — decorative beside the wordmark. */
export function BrandIcon({ size = 28 }: { size?: number }): ReactElement {
  // srcset picks the 2x/4x export for retina displays at small sizes.
  const srcSet =
    size <= 32
      ? '/brand/devweft-icon-32.png 1x, /brand/devweft-icon-64.png 2x, /brand/devweft-icon-128.png 4x'
      : size <= 64
        ? '/brand/devweft-icon-64.png 1x, /brand/devweft-icon-128.png 2x, /brand/devweft-icon-256.png 4x'
        : '/brand/devweft-icon-128.png 1x, /brand/devweft-icon-256.png 2.5x, /brand/devweft-icon-512.png 5x';
  return h('img', {
    className: 'brand-icon',
    src: `/brand/devweft-icon-${size <= 32 ? 32 : size <= 64 ? 64 : 128}.png`,
    srcSet,
    width: size,
    height: size,
    alt: '',
    'aria-hidden': 'true',
    draggable: false,
  });
}

/** Live-text wordmark: “Dev” solid, “Weft” in the brand gradient. */
export function Wordmark(): ReactElement {
  return h(
    'span',
    { className: 'brand-wordmark' },
    'Dev',
    h('span', { className: 'brand-wordmark-weft' }, 'Weft'),
  );
}
