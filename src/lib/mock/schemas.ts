/** Sample schemas live in the public repo so anyone can add one; jsDelivr serves them. */
export const SCHEMAS_REPO = 'https://github.com/shubhamvyas26/devswifttools/tree/main/schemas';
const SCHEMAS_URL = 'https://cdn.jsdelivr.net/gh/shubhamvyas26/devswifttools@main/schemas/index.json';

/** The Mock Data Generator hands a schema to the Schema Generator through this sessionStorage key. */
export const DRAFT_KEY = 'dst:schema-draft';

export type SampleSchema = { id: string; name: string; category: string; description: string; schema: unknown };

let cache: Promise<SampleSchema[]> | null = null;
export function loadSchemas(): Promise<SampleSchema[]> {
  cache ??= fetch(SCHEMAS_URL)
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d: { schemas: SampleSchema[] }) => d.schemas)
    .catch((e) => { cache = null; throw e; });
  return cache;
}
