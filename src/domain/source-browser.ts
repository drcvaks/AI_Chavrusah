export interface ReadingWork {
 id: string; title: string; he_title: string; paths?: string[][];
 base_titles?: string[]; collective_title?: string | { en?: string; he?: string } | null; category_order?: number; category_positions?: Record<string, number>;
}
export type SourceKind = 'ALL' | 'PRIMARY' | 'COMMENTARY';
export function browseSources(works: ReadingWork[], path: string[], query: string, kind: SourceKind, baseTitle?: string) {
 const search = query.trim().toLocaleLowerCase();
 const filtered = works.filter(w => {
  const commentary = !!w.base_titles?.length || w.paths?.some(p => p.some(v => /commentary|commentaries/i.test(v)));
  return (kind === 'ALL' || (kind === 'COMMENTARY' ? commentary : !commentary)) &&
   (!baseTitle || w.base_titles?.includes(baseTitle)) &&
   (!search || `${w.title} ${w.he_title} ${w.paths?.flat().join(' ') ?? ''}`.toLocaleLowerCase().includes(search));
 });
 // Search and explicit base-work matching show direct results; browsing keeps
 // the provider's canonical order instead of alphabetizing the books again.
 if (search || baseTitle) return { categories: [] as { title: string; count: number; order: number }[], works: filtered };
 const categories = new Map<string, { title: string; count: number; order: number }>();
 const leaf = filtered.filter(work => {
  const paths = work.paths?.length ? work.paths : [['Other sources']];
  const counted = new Set<string>();
  let direct = false;
  for (const p of paths) if (path.every((value, i) => p[i] === value)) {
   if (p.length === path.length) direct = true;
   else {
    const title = p[path.length], existing = categories.get(title);
    categories.set(title, { title, count: (existing?.count ?? 0) + (counted.has(title) ? 0 : 1), order: Math.min(existing?.order ?? Infinity, work.category_positions?.[JSON.stringify(p.slice(0, path.length + 1))] ?? work.category_order ?? 999999) });
    counted.add(title);
   }
  }
  return direct;
 });
 const roots = ['Tanakh', 'Mishnah', 'Talmud', 'Midrash', 'Halakhah', 'Kabbalah', 'Liturgy', 'Jewish Thought', 'Chasidut', 'Musar', 'Responsa'];
 return { categories: [...categories.values()].sort((a, b) => path.length ? a.order - b.order : (roots.includes(a.title) ? roots.indexOf(a.title) : 999) - (roots.includes(b.title) ? roots.indexOf(b.title) : 999) || a.order - b.order), works: leaf };
}
