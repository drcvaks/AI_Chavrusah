export interface LibraryCategory { key: string; parent_key: string | null; path: string[]; title: string; he_title: string; position: number; total: number; approved: number }
export interface LibraryWork { id: string; title: string; he_title: string; paths: string[][]; authors: { en?: string; he?: string; slug?: string }[]; metadata: Record<string, unknown>; current_approval_id: string | null; approved: boolean; excluded: boolean; category_keys: string[]; synced_at: string }
export interface LibrarySync { synced_at: string; work_count: number; new_count: number; removed_count: number; new_titles: string[] }
export interface LibraryOverview { revision: number; sync: LibrarySync | null; total: number; approved: number; categories: LibraryCategory[] }
export interface LibraryPage { total: number; revision: number; works: LibraryWork[] }
export type LibraryStatus = 'ALL' | 'APPROVED' | 'UNAPPROVED' | 'REVIEW';
export interface Selection { id: string; approved: boolean; category_keys: string[] }
export interface DraftSelection extends Selection { next: boolean }
export interface Edition { versionTitle: string; language: string; languageFamilyName: string; license: string; versionSource: string; version_key?: string; allowed?: boolean; preferred?: boolean; hebrewTitle?: string; notes?: string }
export interface EditionUsage { work_id:string; title:string; he_title:string; preferred:boolean }
export interface BulkEditionTarget { id:string; title:string; he_title:string; approved:boolean; version_key:string|null; allowed:boolean; preferred:boolean; needs_check:boolean; blocked:boolean }
export interface EditionIndexStatus { total:number;indexed:number;fresh:number;queued:number;running:number;failed:number;updated_at:string|null;export_date:string|null }
export interface BulkEditionPreview { revision:number; works:BulkEditionTarget[];index?:EditionIndexStatus }
export interface EditionChoice extends Edition { version_key: string; allowed: boolean; preferred: boolean; allowed_elsewhere?:EditionUsage[] }
export interface ContentSection { label: string; reference: string; sample: string; segments: number; children: ContentSection[] }
export interface WorkInspection { metadata: Record<string, unknown>; contents: ContentSection[]; revision: number; editions: EditionChoice[] }
export interface AdminPreview { reference: string; text: string; version_title: string; language: string; purpose: string; approved_evidence: false; provenance: Record<string, unknown> }
export type { SectionReview, ReviewColumn, ReviewSegment } from '../../supabase/functions/_shared/library/review';
export type { ShortlistSnapshot, ShortlistData, ShortlistEdition } from '../../supabase/functions/_shared/library/shortlist';
export interface LinkedSourceGroup { id:string; title:string; he_title:string; editions:Edition[]; references:{reference:string;anchor:string}[] }
export function readableSections(contents: ContentSection[]): ContentSection[] { return contents.flatMap(section => section.children.length ? readableSections(section.children) : [section]); }
export function preferredEdition(editions: Edition[]) {
  return editions.find(e => e.preferred && e.languageFamilyName === 'hebrew') ?? editions.find(e => e.preferred && e.languageFamilyName === 'english') ?? editions.find(e => e.preferred) ?? editions[0] ?? null;
}
export function selectionCounts(category: LibraryCategory, changes: Record<string, DraftSelection>) {
  return category.approved + Object.values(changes).filter(c => c.category_keys.includes(category.key)).reduce((n, c) => n + Number(c.next) - Number(c.approved), 0);
}
export function filteredCategoryCounts(category:LibraryCategory,changes:Record<string,DraftSelection>,status:LibraryStatus){
  if(status!=='APPROVED'&&status!=='UNAPPROVED')return {total:category.total,checked:selectionCounts(category,changes)};
  const approved=status==='APPROVED',total=approved?category.approved:category.total-category.approved;
  return {total,checked:(approved?total:0)+Object.values(changes).filter(c=>c.category_keys.includes(category.key)&&c.approved===approved).reduce((n,c)=>n+Number(c.next)-Number(c.approved),0)};
}

export type { ReadingDivision, ReadingNavigation } from '../../supabase/functions/_shared/library/navigation';
