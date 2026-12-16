export interface LibraryCategory { key: string; parent_key: string | null; path: string[]; title: string; he_title: string; position: number }
export interface CatalogWork { title: string; he_title: string; category_keys: string[]; policy_category_keys: string[]; paths: string[][]; authors: unknown[]; metadata: Record<string, unknown> }
export interface NormalizedCatalog { categories: LibraryCategory[]; works: CatalogWork[] }
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Sefaria object.');
  return value as Record<string, unknown>;
}
export function required(value: unknown): string { if (typeof value !== 'string' || !value.trim()) throw new Error('Incomplete Sefaria metadata.'); return value; }
export function normalizeCatalog(value: unknown): NormalizedCatalog {
  const categories = new Map<string, LibraryCategory>(); const works = new Map<string, CatalogWork>(); let position = 0;
  function walk(nodes: unknown, path: string[] = []) {
    if (!Array.isArray(nodes) || path.length > 20) throw new Error('Invalid Sefaria category tree.');
    for (const item of nodes) {
      const node = record(item);
      if ('category' in node) {
        const title = required(node.category); const next = [...path, title]; const key = JSON.stringify(next);
        categories.set(key, { key, parent_key: path.length ? JSON.stringify(path) : null, path: next, title, he_title: typeof node.heCategory === 'string' ? node.heCategory : '', position: position++ });
        walk(node.contents ?? [], next);
      } else {
        const title = required(node.title); if (!path.length) throw new Error('Work lacks category placement.');
        const categoryKeys = path.map((_, i) => JSON.stringify(path.slice(0, i + 1)));
        const existing = works.get(title);
        const policyKeys = path.map((_, i) => policyCategory(path.slice(0, i + 1)));
        if (existing) { existing.category_keys = [...new Set([...existing.category_keys, ...categoryKeys])]; existing.policy_category_keys = [...new Set([...existing.policy_category_keys, ...policyKeys])]; if (!existing.paths.some(p => JSON.stringify(p) === JSON.stringify(path))) existing.paths.push(path); }
        else works.set(title, { title, he_title: typeof node.heTitle === 'string' ? node.heTitle : '', category_keys: categoryKeys, policy_category_keys: policyKeys, paths: [path], authors: Array.isArray(node.authors) ? node.authors : [], metadata: node });
      }
    }
  }
  walk(value); if (!works.size || !categories.size) throw new Error('Empty Sefaria catalog.');
  return { categories: [...categories.values()], works: [...works.values()] };
}
export function plainText(value: string): string {
  const entities: Record<string, string> = { nbsp: ' ', thinsp: '\u2009', ensp: '\u2002', emsp: '\u2003', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', lrm: '\u200e', rlm: '\u200f' };
  return value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?\s*>|<\/p>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
      if (!name.startsWith('#')) return entities[name] ?? entity;
      const point = name.toLowerCase().startsWith('#x') ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : entity;
    });
}
export function textSegments(value: unknown): string[] {
  if (typeof value === 'string') return [plainText(value)];
  if (Array.isArray(value)) return value.flatMap(textSegments);
  throw new Error('Unexpected Sefaria text structure.');
}
export function policyCategory(path: string[]) { return 'sefaria/' + path.map(s => encodeURIComponent(s).toLowerCase()).join('/'); }
