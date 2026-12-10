// Mermaid diagram source view (M5-02 correction, DW-003/DW-021; ADR-019,
// ADR-028): the `mermaid` package cannot ship — the ADR-028 licence gate
// refuses bundled dependencies of mermaid 12.4.1 (elkjs EPL-2.0 OR
// GPL-3.0-or-later, khroma NOASSERTION, dompurify) and only the owner can
// record licence exceptions. Until a licence-clean renderer exists (or an
// owner exception is recorded), every diagram renders as its inert source
// with a visible note — never as markup, never via a weakened CSP.

export const DIAGRAM_UNAVAILABLE_MESSAGE = 'Diagram rendering is not available; showing source.';

export interface DiagramSourceView {
  source: string;
  message: string;
}

/** The inert rendering for any diagram: source carried as data for a text
 * node, with the note telling the user why they see source. */
export function diagramSourceView(source: string): DiagramSourceView {
  return { source, message: DIAGRAM_UNAVAILABLE_MESSAGE };
}
