import type { SourceHit } from './sources';
import { hitSegment, hitSegments, type ReadingSegment } from './reader';
import type { PassageFormatting, PassageRun } from '../../supabase/functions/_shared/library/formatting';

export interface SheetEntry { id: string; reference: string; hit_ids: string[]; note: string }
export interface OpenSheetEntry extends SheetEntry { hits: SourceHit[]; blocked: boolean }
export interface SourceSheet { id: string; title: string; introduction: string; revision: number; entries: OpenSheetEntry[] }
export interface SheetSummary { id: string; title: string; count: number; updated_at: string }
export const newReadingId = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const n = Math.floor(Math.random() * 16); return (c === 'x' ? n : (n & 3) | 8).toString(16); });

// Save only pointers and the learner's writing. Displayed source snapshots are
// deliberately excluded, even if the caller supplies extra properties.
export function sheetPointers(entries: SheetEntry[]): SheetEntry[] {
 return entries.map(e => ({ id: e.id, reference: e.reference, hit_ids: [...e.hit_ids], note: e.note }));
}
export function passageEntries(references: string[], hits: SourceHit[]): SheetEntry[] {
 const index = indexSheetPassages(hits);
 return references.map(reference => {
  const matching = hits.filter(hit => indexedPassage(index, hit, reference)?.text.trim());
  if (!matching.length) throw new Error('Choose an addressed passage with text before adding it.');
  return { id: newReadingId(), reference, hit_ids: matching.map(h => h.id), note: '' };
 });
}
export function indexSheetPassages(hits: SourceHit[]) {
 const result = new Map<string, Map<string, ReadingSegment>>();
 for (const hit of hits) if (!result.has(hit.id)) result.set(hit.id, new Map(hitSegments(hit).map(s => [s.reference, s])));
 return result;
}
export function indexedPassage(index: ReturnType<typeof indexSheetPassages>, hit: SourceHit, reference: string) {
 return index.get(hit.id)?.get(reference) ?? (reference === hit.canonical_ref ? hitSegment(hit, reference) : undefined);
}
export function moveSheetEntry<T>(entries: T[], index: number, direction: -1 | 1): T[] {
 const next = index + direction;
 if (index < 0 || index >= entries.length || next < 0 || next >= entries.length) return entries;
 const result = [...entries]; [result[index], result[next]] = [result[next], result[index]]; return result;
}
export const escapeSheetHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
function runsHtml(runs: PassageRun[]) {
 return runs.map(run => {
  let text = escapeSheetHtml(run.text);
  if (run.italic) text = `<em>${text}</em>`;
  if (run.bold) text = `<strong>${text}</strong>`;
  if (run.underline) text = `<u>${text}</u>`;
  if (run.superscript || run.noteId) text = `<sup>${text}</sup>`;
  return text;
 }).join('');
}
function passageHtml(text: string, format?: PassageFormatting) {
 if (!format) return text.split(/\n\s*\n/).map(p => `<p>${escapeSheetHtml(p)}</p>`).join('');
 return format.paragraphs.map(p => `<p>${runsHtml(p)}</p>`).join('') + (format.notes.length ? `<aside>${format.notes.map(n => `<div><b>[${escapeSheetHtml(n.label)}]</b>${n.paragraphs.map(p => `<p>${runsHtml(p)}</p>`).join('')}</div>`).join('')}</aside>` : '');
}
export function sourceSheetHtml(sheet: SourceSheet, language: 'BOTH' | 'HEBREW' | 'ENGLISH' = 'BOTH', options: { showEditions?: boolean } = {}) {
 if (sheet.entries.some(e => e.blocked)) throw new Error('Some sources are no longer approved. Remove the unavailable entries before printing.');
 const passages = indexSheetPassages(sheet.entries.flatMap(e => e.hits));
 const entries = sheet.entries.map((entry, index) => {
  const ordered = [...entry.hits].sort((a, b) => Number(b.language === 'he') - Number(a.language === 'he'));
  const columns = ordered.filter(h => language === 'BOTH' || (language === 'HEBREW' ? h.language === 'he' : h.language !== 'he')).map(hit => {
   const segment = indexedPassage(passages, hit, entry.reference);
   if (!segment) throw new Error('The selected passage is unavailable. Reopen the sheet before printing.');
   const license = String(hit.provenance_metadata.license ?? 'Unspecified');
   return `<td dir="${hit.language === 'he' ? 'rtl' : 'ltr'}" class="${hit.language === 'he' ? 'hebrew' : 'english'}">${passageHtml(segment.text, segment.format)}<footer>${options.showEditions === false ? '' : escapeSheetHtml(hit.version_title) + ' · '}${escapeSheetHtml(license)} · Sefaria</footer></td>`;
  });
  return `<section><h2>${index + 1}. ${escapeSheetHtml(entry.reference)}</h2>${columns.length ? `<table><tbody><tr>${columns.join('')}</tr></tbody></table>` : '<p>No selected language in this source.</p>'}${entry.note ? `<div class="note"><b>Learning note</b><p>${escapeSheetHtml(entry.note)}</p></div>` : ''}</section>`;
 }).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'"><title>${escapeSheetHtml(sheet.title)}</title><style>@page{margin:18mm}*{box-sizing:border-box}body{font:17px/1.65 Georgia,serif;color:#182e34;margin:0}h1{font-size:30px;margin:0 0 10px}h2{font:600 17px/1.5 sans-serif;margin:0 0 14px}p{margin:0 0 12px;white-space:pre-wrap}section{border-top:1px solid #cfd6d0;margin-top:25px;padding-top:18px}table{width:100%;border-collapse:collapse;table-layout:fixed}td{width:50%;vertical-align:top;padding:0 12px;overflow-wrap:anywhere}.hebrew{font:21px/1.9 'Times New Roman',serif;text-align:right}.english{text-align:left}footer,aside{font:12px/1.5 sans-serif;color:#41565b;margin-top:16px}aside p{display:inline;margin-left:5px}aside>div{margin:6px 0}.note{padding:14px;background:#f5f4ef;margin-top:14px;white-space:pre-wrap}.note b{font:600 12px sans-serif}sup{font-size:.7em;color:#285e85}h1,h2{break-after:avoid}tr,p{orphans:3;widows:3}</style></head><body><h1>${escapeSheetHtml(sheet.title)}</h1>${sheet.introduction ? `<p>${escapeSheetHtml(sheet.introduction)}</p>` : ''}${entries}</body></html>`;
}
