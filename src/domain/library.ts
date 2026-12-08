export interface LibraryCategory { key: string; parent_key: string | null; path: string[]; title: string; he_title: string; position: number; total: number; approved: number }
export interface LibraryWork { id: string; title: string; he_title: string; paths: string[][]; authors: { en?: string; he?: string; slug?: string }[]; metadata: Record<string, unknown>; current_approval_id: string | null; approved: boolean; excluded: boolean; category_keys: string[]; synced_at: string }
export interface LibrarySync { synced_at: string; work_count: number; new_count: number; removed_count: number; new_titles: string[] }
export interface LibraryOverview { revision: number; sync: LibrarySync | null; total: number; approved: number; categories: LibraryCategory[] }
export interface LibraryPage { total: number; revision: number; works: LibraryWork[] }
export type LibraryStatus = 'ALL' | 'APPROVED' | 'UNAPPROVED' | 'REVIEW';
export interface Selection { id: string; approved: boolean; category_keys: string[] }
export interface DraftSelection extends Selection { next: boolean }
export interface Edition { versionTitle: string; language: string; languageFamilyName: string; license: string; versionSource: string }
export function selectionCounts(category: LibraryCategory, changes: Record<string, DraftSelection>) {
  return category.approved + Object.values(changes).filter(c => c.category_keys.includes(category.key)).reduce((n, c) => n + Number(c.next) - Number(c.approved), 0);
}
