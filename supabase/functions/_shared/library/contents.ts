import { record } from './catalog.ts';
export interface ContentSection { label: string; reference: string; sample: string; segments: number; children: ContentSection[] }
// Shape positions retain their provider offsets. In particular, the initial
// empty Talmud sides must not shift 2a into 1a.
export function contentSections(shape: unknown, metadata: Record<string, unknown>): ContentSection[] {
  let count = 0;
  function address(index: number, kind: string) { return kind === 'Talmud' ? `${Math.floor(index / 2) + 1}${index % 2 ? 'b' : 'a'}` : String(index + 1); }
  function addresses(node: unknown, title: string, parent = ''): string[] | null {
    if (!node || typeof node !== 'object') return null;
    const n = node as Record<string, unknown>; const name = parent ? n.default ? parent : parent + ', ' + String(n.title ?? n.key ?? '') : String(n.title ?? metadata.title ?? '');
    if (name === title && Array.isArray(n.addressTypes)) return n.addressTypes as string[];
    if (Array.isArray(n.nodes)) for (const child of n.nodes) { const found = addresses(child, title, name); if (found) return found; }
    return null;
  }
  function numbered(chapters: unknown[], base: string, types: string[], depth = 0): ContentSection[] {
    if (depth > 12) throw new Error('Unsupported contents depth.');
    return chapters.flatMap((part, i) => {
      if (++count > 20000) throw new Error('Contents too large; use an exact reference.');
      if (typeof part !== 'number' && !Array.isArray(part)) return [];
      if (typeof part === 'number' && part === 0) return [];
      const number = address(i, types[depth] ?? 'Integer'); const reference = base + (depth ? ':' : ' ') + number;
      const children = Array.isArray(part) ? numbered(part, reference, types, depth + 1) : [];
      return [{ label: (types[depth] === 'Talmud' ? 'Daf ' : depth === 0 ? 'Chapter / section ' : 'Section ') + number, reference, sample: children[0]?.sample ?? reference + ':1', segments: typeof part === 'number' ? part : children.length, children }];
    });
  }
  function nodes(value: unknown): ContentSection[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap(v => {
      const n = record(v);
      if (n.isComplex === true) return nodes(n.chapters);
      if (typeof n.title !== 'string') return [];
      const types = addresses(metadata.schema, n.title) ?? ['Integer'];
      if (typeof n.chapters === 'number') return [{ label: n.title, reference: n.title, sample: n.title + ' 1', segments: n.chapters, children: [] }];
      if (!Array.isArray(n.chapters)) return [];
      const children = numbered(n.chapters, n.title, types);
      return n.book === n.title ? children : [{ label: n.title, reference: n.title, sample: children[0]?.sample ?? n.title + ' 1', segments: children.length, children }];
    });
  }
  return nodes(shape);
}
