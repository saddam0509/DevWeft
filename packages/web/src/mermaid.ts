// Mermaid sandbox (M5-02, DW-003/DW-021; ADR-019): the library loads
// lazily via dynamic import() only when a diagram is viewed, initializes
// at strict security level (labels sanitized, click directives off), and
// its SVG output is shown as a non-executing data: image — never inline
// markup in the UI origin. Any failure falls back to the diagram source
// rendered as inert code. The strict CSP is unchanged.

export interface MermaidInitConfig {
  startOnLoad: boolean;
  securityLevel: string;
  theme: string;
}

export const MERMAID_INIT_CONFIG: MermaidInitConfig = {
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'default',
};

export type MermaidRenderResult =
  | { ok: true; svg: string }
  | { ok: false; source: string };

/** Escape an SVG string into a data: image URI. Percent-encoding every
 * unsafe byte means no `<`, `>`, `"` or scheme text survives literally,
 * so the URI can never break out into markup when used as an img src. */
export function svgToImageDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export interface DiagramFallback {
  ok: false;
  source: string;
  message: string;
}

/** The inert fallback for any diagram that cannot render safely: the
 * source is carried as data for a text node, with an explanatory note. */
export function fallbackForDiagram(result: MermaidRenderResult): DiagramFallback {
  if (result.ok) throw new Error('fallbackForDiagram called on a successful render');
  return {
    ok: false,
    source: result.source,
    message: 'Diagram could not be rendered; showing source.',
  };
}

interface MermaidModule {
  initialize(config: MermaidInitConfig): void;
  render(id: string, source: string): Promise<{ svg: string }>;
}

let cached: MermaidModule | null = null;
let counter = 0;

/** Render one diagram source to SVG. Loads mermaid on first use only. */
export async function renderDiagram(source: string): Promise<MermaidRenderResult> {
  try {
    if (cached === null) {
      const mod = (await import('mermaid')) as unknown as { default: MermaidModule };
      cached = mod.default;
      cached.initialize(MERMAID_INIT_CONFIG);
    }
    counter += 1;
    const { svg } = await cached.render(`dw-diagram-${counter}`, source);
    return { ok: true, svg };
  } catch {
    return { ok: false, source };
  }
}
