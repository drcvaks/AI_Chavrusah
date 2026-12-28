import { record } from './catalog.ts';
import {formatPassage,formattedPlainText,type PassageFormatting} from './formatting.ts';
import { fetchExactText, resolveSectionReference, type Fetcher } from './sefaria.ts';
import type { GatewayServices } from '../sources/handler.ts';
export interface ReviewSegment { number: number; text: string;format?:PassageFormatting }
export interface ReviewColumn { version_key: string; version_title: string; language: string; segments: ReviewSegment[]; license?: string; version_source?: string; error?: string }
export interface SectionReview { reference: string; hebrew: ReviewColumn | null; english: ReviewColumn | null; purpose: 'ADMIN_REVIEW_ONLY'; approved_evidence: false }
export function sectionSegments(raw: unknown): ReviewSegment[] {
  if (!Array.isArray(raw) || raw.some(text => typeof text !== 'string')) throw new Error('Unexpected section structure; select a bottom-level section.');
  // Keep empty entries and original positions: a missing translation must never
  // shift subsequent verses up, or be filled using a different edition.
  return raw.map((text, i) => {const format=formatPassage(text);return {number:i+1,text:formattedPlainText(format),...(/<\/?[A-Za-z]/.test(text)?{format}:{})};});
}
export async function reviewSection(services: GatewayServices, provider: Fetcher, actor: string, work: Record<string, unknown>, body: Record<string, unknown>): Promise<SectionReview> {
  if (typeof body.reference !== 'string' || !body.reference.trim() || body.reference.length > 300) throw new Error('Select a chapter or section.');
  const configuration = record(await services.rpc('library_edition_config', { p_actor: actor, p_work: work.id }));
  const editions = Array.isArray(configuration.editions) ? configuration.editions : [];
  const selected = (key: unknown, family: string) => {
    if (key == null || key === '') return null;
    const edition = editions.find(e => e.version_key === key && e.languageFamilyName === family);
    if (!edition) throw new Error(`Select a current ${family} edition.`);
    return edition;
  };
  const he = selected(body.hebrew_version_key, 'hebrew'); const en = selected(body.english_version_key, 'english');
  const versions = [he, en].filter(Boolean); if (!versions.length) throw new Error('Choose a Hebrew edition or an English translation.');
  const args = { p_actor: actor, p_work: work.id, p_versions: versions.map(e => e.version_key) };
  const before = record(await services.rpc('library_review_permissions', args));
  const reference = await resolveSectionReference(provider, body.reference, String(work.title));
  async function column(edition: typeof he): Promise<ReviewColumn | null> {
    if (!edition) return null;
    const result: ReviewColumn = { version_key: edition.version_key, version_title: edition.versionTitle, language: edition.language, segments: [] };
    if (before[edition.version_key] !== true) return { ...result, error: 'This edition is blocked or unavailable under the global source policy.' };
    try { const data = await fetchExactText(provider, reference, String(work.title), edition); return { ...result, segments: sectionSegments(data.rawSegments), license: String(data.provenance.license), version_source: String(data.provenance.version_source) }; }
    catch (error) { return { ...result, error: error instanceof Error ? error.message : 'This edition could not be loaded.' }; }
  }
  const [hebrew, english] = await Promise.all([column(he), column(en)]);
  const after = record(await services.rpc('library_review_permissions', args));
  for (const col of [hebrew, english]) if (col && after[col.version_key] !== true) { col.segments = []; delete col.license; delete col.version_source; col.error = 'Access changed. This edition is blocked or unavailable under current source policy.'; }
  return { reference, hebrew, english, purpose: 'ADMIN_REVIEW_ONLY', approved_evidence: false };
}
