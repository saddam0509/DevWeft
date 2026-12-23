// The controller sends `style-src 'self'` (ADR-019). xterm's DOM renderer
// writes its theme and cell sizes into <style> elements and its RGB
// colours into style attributes, which that policy blocks. Re-apply both
// through CSSOM (constructable stylesheet, `style.cssText`), which the
// policy allows — the CSP stays strict.

export function applyXtermStyles(root: HTMLElement): () => void {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  let css = '';
  const sync = (): void => {
    const next = Array.from(root.querySelectorAll('style'), (s) => s.textContent ?? '').join('\n');
    if (next !== css) { css = next; sheet.replaceSync(next); }
    for (const el of root.querySelectorAll<HTMLElement>('[style]')) el.style.cssText = el.getAttribute('style') ?? '';
  };
  // Attribute changes are not observed, so re-applying cannot loop.
  const observer = new MutationObserver(sync);
  observer.observe(root, { childList: true, subtree: true, characterData: true });
  sync();
  return () => {
    observer.disconnect();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
  };
}
