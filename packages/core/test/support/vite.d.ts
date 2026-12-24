/** Vitest reads files for us, so that rule tests need no Node types (the rules must not know Node either). */
interface ImportMeta {
  glob<T>(pattern: string, options: { query: string; import: string; eager: true }): Record<string, T>;
}
