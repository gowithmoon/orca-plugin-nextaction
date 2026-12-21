/** A context always reads with `@` (GLOSSARY: 上下文); a label never gets one. */
export function formatContext(context: string): string {
  return context.startsWith("@") ? context : `@${context}`;
}
