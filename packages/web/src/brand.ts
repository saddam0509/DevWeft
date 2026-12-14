// Brand lockup (R-H20 webui-brand-polish; DESIGN §02/§04, owner
// decisions 2026-12-14): the cropped woven-D icon plus the live-text
// wordmark. "Dev" renders in --text-primary, "Weft" in the theme
// gradient (--wordmark-weft-* tokens; forced-colors/print fall back
// to solid CanvasText in styles.css). The icon files are derived by
// scripts/brand/crop-icon.py from the supplied artwork — never
// recoloured here; CSS only sizes them.
//
// JSX-free (createElement) like the other node --test renderable
// modules, so every consumer — .tsx shell and .ts views alike — can
// import it and server tests can render it.
import { createElement, type ReactElement } from 'react';

const h = createElement;

/** Cropped icon in the top bar (28px) and welcome screen (96px). */
export function BrandIcon({ size = 28 }: { size?: number }): ReactElement {
  // srcset picks the 2x/4x export for retina displays at small sizes.
  const srcSet =
    size <= 32
      ? '/brand/devweft-icon-32.png 1x, /brand/devweft-icon-64.png 2x, /brand/devweft-icon-128.png 4x'
      : size <= 64
        ? '/brand/devweft-icon-64.png 1x, /brand/devweft-icon-128.png 2x, /brand/devweft-icon-256.png 4x'
        : '/brand/devweft-icon-128.png 1x, /brand/devweft-icon-256.png 2.5x, /brand/devweft-icon-512.png 5x';
  return h('img', {
    className: 'br-brand-icon',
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
    { className: 'br-wordmark' },
    'Dev',
    h('span', { className: 'br-wordmark-weft' }, 'Weft'),
  );
}
