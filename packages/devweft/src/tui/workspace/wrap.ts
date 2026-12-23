import { displayWidth } from '../model.ts';

/** Word wrap by display width. */
export function wrap(text: string, width: number): string[] {
  if (width <= 0) return [];
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      if (word === '') continue;
      if (displayWidth(line + word) <= width) { line += word; continue; }
      if (line.trim() !== '') out.push(line.trimEnd());
      line = word.trimStart();
      while (displayWidth(line) > width) { out.push(line.slice(0, width)); line = line.slice(width); }
    }
    out.push(line.trimEnd());
  }
  return out;
}
