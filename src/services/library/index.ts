import { requireSupabase } from '../../lib/supabase';
import type { AdminPreview, BulkEditionPreview, ContentSection, Edition, EditionChoice, EditionIndexStatus, LibraryOverview, LibraryPage, LibraryStatus, LibrarySync, LibraryWork, SectionReview, Selection, WorkInspection, ShortlistSnapshot, LinkedSourceGroup } from '../../domain/library';
import type { SourceHit } from '../../domain/sources';
import { retryableRead } from '../read-retry';
function fail(error: { code?: string; message: string } | null) { if (error) throw new Error(error.code === 'PT409' ? 'The library changed elsewhere. Your draft is retained; reload before saving.' : error.message); }
export async function libraryOverview() { const { data, error } = await requireSupabase().rpc('library_overview'); fail(error); return data as unknown as LibraryOverview; }
export async function libraryPage(query: string, category: string | null, status: LibraryStatus, offset: number) { const { data, error } = await requireSupabase().rpc('library_page', { p_query: query, p_category: category!, p_status: status, p_offset: offset }); fail(error); return data as unknown as LibraryPage; }
export async function categorySelection(category: string) { const { data, error } = await requireSupabase().rpc('library_category_selection', { p_category: category }); fail(error); return data as unknown as Selection[]; }
export async function saveLibrary(revision: number, changes: { id: string; approved: boolean }[]) { const { error } = await requireSupabase().rpc('library_save', { p_expected_revision: revision, p_changes: changes }); fail(error); }
async function invoke<T>(body: Record<string, string>): Promise<T> {
  let result=await requireSupabase().functions.invoke('source-library',{body});
  if(retryableRead(body.action,result.error)){await new Promise(resolve=>setTimeout(resolve,350));result=await requireSupabase().functions.invoke('source-library',{body});}
  const {data,error}=result;
  if (error) { let message = 'Source library unavailable. Check your connection and try again.'; if ('context' in error && error.context instanceof Response) { try { const detail = await error.context.json(); if (typeof detail.error === 'string') message = detail.error; } catch {} } throw new Error(message); }
  return data as T;
}
export async function syncLibrary() { return (await invoke<{ sync: LibrarySync }>({ action: 'sync' })).sync; }
export async function inspectWork(id: string) { return (await invoke<{ metadata: Record<string, unknown> }>({ action: 'detail', work_id: id })).metadata; }
export async function inspectLibraryWork(id: string) { return invoke<WorkInspection>({ action: 'detail', work_id: id }); }
export async function treeWorks(category: string, offset = 0,status:LibraryStatus='ALL') { const { data, error } = await requireSupabase().rpc('library_tree_works', { p_category: category, p_offset: offset,p_status:status }); fail(error); return data as unknown as LibraryPage; }
export async function getLibraryWork(id:string){const {data,error}=await requireSupabase().rpc('library_get_work',{p_id:id});fail(error);return data as unknown as LibraryWork|null;}
export async function bulkEditionTargets(version:string,category:string){const {data,error}=await requireSupabase().rpc('library_bulk_edition_targets',{p_version:version,p_category:category});fail(error);return data as unknown as BulkEditionPreview;}
export async function checkEditionCatalog(workId:string){return invoke<{checked:boolean}>({action:'edition_catalog',work_id:workId});}
export async function editionIndexStatus(category:string|null=null){const {data,error}=await requireSupabase().rpc('library_edition_index_status',{p_category:category!});fail(error);return data as unknown as EditionIndexStatus;}
export async function requestEditionIndex(category:string|null=null,version:string|null=null,force=false){const {data,error}=await requireSupabase().rpc('library_edition_index_request',{p_category:category!,p_version:version!,p_force:force});fail(error);return data as unknown as EditionIndexStatus;}
export async function applyEdition(version:string,category:string,revision:number,ids:string[],makeDefault:boolean){const {data,error}=await requireSupabase().rpc('library_apply_edition',{p_version:version,p_category:category,p_expected_revision:revision,p_work_ids:ids,p_default:makeDefault});fail(error);return data as {applied:number;revision:number};}
export async function saveEditionChoices(workId: string, revision: number, editions: EditionChoice[]) { const { error } = await requireSupabase().rpc('library_save_editions', { p_work: workId, p_expected_revision: revision, p_choices: editions.map(e => ({ version_key: e.version_key, allowed: e.allowed, preferred: e.preferred })) }); fail(error); }
export async function previewEdition(workId: string, versionKey: string, reference: string) { return (await invoke<{ preview: AdminPreview }>({ action: 'preview', work_id: workId, version_key: versionKey, reference })).preview; }
export async function reviewLibrarySection(workId: string, reference: string, hebrew: string | null, english: string | null) { return (await invoke<{ review: SectionReview }>({ action: 'review_section', work_id: workId, reference, ...(hebrew ? { hebrew_version_key: hebrew } : {}), ...(english ? { english_version_key: english } : {}) })).review; }
export async function availableWorks() { const { data, error } = await requireSupabase().rpc('library_available'); fail(error); return data as unknown as import('../../domain/source-browser').ReadingWork[]; }
export async function editions(workId: string, sessionId: string) { return (await invoke<{ versions: Edition[] }>({ action: 'versions', work_id: workId, session_id: sessionId })).versions; }
export async function retrieveLibrary(workId: string, sessionId: string, reference: string, edition: Edition) { return (await invoke<{ hit: SourceHit }>({ action: 'retrieve', work_id: workId, session_id: sessionId, reference, version_title: edition.versionTitle, language: edition.language })).hit; }
export async function editionShortlist(workId:string,refresh=false){return (await invoke<{shortlist:ShortlistSnapshot}>({action:'shortlist',work_id:workId,refresh:String(refresh)})).shortlist;}
export async function readingContents(workId:string,sessionId:string){return (await invoke<{contents:ContentSection[]}>({action:'contents',work_id:workId,session_id:sessionId})).contents;}
export async function linkedSources(workId:string,sessionId:string,reference:string){return (await invoke<{groups:LinkedSourceGroup[]}>({action:'links',work_id:workId,session_id:sessionId,reference})).groups;}

export async function readingNavigation(workId:string,sessionId:string){return (await invoke<{navigation:import('../../domain/library').ReadingNavigation}>({action:'navigation',work_id:workId,session_id:sessionId})).navigation;}
