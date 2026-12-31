export interface ReadingWork {
 id: string; title: string; he_title: string; paths?: string[][];
 base_titles?: string[]; collective_title?: string | { en?: string; he?: string } | null; category_order?: number; category_positions?: Record<string, number>;
}
export type SourceKind = 'ALL' | 'PRIMARY' | 'COMMENTARY';

export interface WorkGroup {
 key: string;
 root: string;
 title: string;
 order: number;
 works: ReadingWork[];
}

const ROOT_ORDER = ['Tanakh', 'Mishnah', 'Talmud', 'Midrash', 'Halakhah', 'Kabbalah', 'Liturgy', 'Jewish Thought', 'Chasidut', 'Musar', 'Responsa'];

export function isCommentaryWork(work: ReadingWork): boolean {
 return !!work.base_titles?.length || !!work.paths?.some(p => p.some(v => /commentary|commentaries/i.test(v)));
}

export function groupApprovedWorks(works: ReadingWork[], query: string, kind: SourceKind, activeRoot?: string | null): { roots: string[]; groups: WorkGroup[] } {
 const search = query.trim().toLocaleLowerCase();
 const filtered = works.filter(w => {
  const commentary = isCommentaryWork(w);
  return (kind === 'ALL' || (kind === 'COMMENTARY' ? commentary : !commentary)) &&
   (!search || `${w.title} ${w.he_title} ${w.paths?.flat().join(' ') ?? ''}`.toLocaleLowerCase().includes(search));
 });
 const rootSet = new Set<string>();
 const map = new Map<string, WorkGroup>();
 for (const work of filtered) {
  const paths=work.paths?.length?work.paths:[['Other sources']];
  for(const path of paths)if(path[0])rootSet.add(path[0]);
  const primaryPath = (activeRoot?paths.find(p=>p[0]===activeRoot):paths[0])??paths[0];
  const root = primaryPath[0];
  if (activeRoot && root !== activeRoot) continue;
  const sub = primaryPath.length >= 2 && !/commentary|commentaries/i.test(primaryPath[1])
   ? primaryPath[1]
   : primaryPath.length >= 3
    ? `${primaryPath[1]} · ${primaryPath[2]}`
    : root;
  const key = `${root}::${sub}`;
  const order = work.category_positions?.[JSON.stringify(primaryPath.slice(0, 2))] ?? work.category_order ?? 999999;
  const existing = map.get(key);
  if (existing) {
   existing.works.push(work);
   existing.order = Math.min(existing.order, order);
  } else {
   map.set(key, { key, root, title: sub, order, works: [work] });
  }
 }
 const rootRank = (name: string) => { const idx = ROOT_ORDER.indexOf(name); return idx >= 0 ? idx : 999; };
 const roots = [...rootSet].sort((a, b) => rootRank(a) - rootRank(b) || a.localeCompare(b));
 const groups = [...map.values()].sort((a, b) => rootRank(a.root) - rootRank(b.root) || a.order - b.order || a.title.localeCompare(b.title));
 return { roots, groups };
}

export function browseSources(works: ReadingWork[], path: string[], query: string, kind: SourceKind, baseTitle?: string) {
 const search = query.trim().toLocaleLowerCase();
 const filtered = works.filter(w => {
  const commentary = isCommentaryWork(w);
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
 return { categories: [...categories.values()].sort((a, b) => path.length ? a.order - b.order : (ROOT_ORDER.includes(a.title) ? ROOT_ORDER.indexOf(a.title) : 999) - (ROOT_ORDER.includes(b.title) ? ROOT_ORDER.indexOf(b.title) : 999) || a.order - b.order), works: leaf };
}
