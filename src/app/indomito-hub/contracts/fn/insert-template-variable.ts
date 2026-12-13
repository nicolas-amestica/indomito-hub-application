/** Inserta una variable en la selección actual y devuelve la nueva posición del cursor. */
export function insertTemplateVariable(
  content: string,
  variableKey: string,
  selectionStart: number,
  selectionEnd = selectionStart,
): { content: string; cursor: number } {
  const token = `{{${variableKey}}}`;
  const start = Math.max(0, Math.min(selectionStart, content.length));
  const end = Math.max(start, Math.min(selectionEnd, content.length));
  return {
    content: `${content.slice(0, start)}${token}${content.slice(end)}`,
    cursor: start + token.length,
  };
}
