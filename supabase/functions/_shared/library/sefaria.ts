import { record, required, textSegments } from './catalog.ts';
export type Fetcher = (url: string) => Promise<unknown>;
export async function sefariaFetch(path: string,timeout=45000): Promise<unknown> {
  if (!path.startsWith('/api/')) throw new Error('Invalid provider path.');
  const response = await fetch('https://www.sefaria.org' + path, { headers: { 'User-Agent': 'AI-Chavrusah/0.1 (approved source library)' }, signal: AbortSignal.timeout(timeout), redirect: 'error' });
  if (!response.ok) throw new Error(`Sefaria request failed (${response.status}). Try again later.`);
  const limit = path.startsWith('/api/index?') ? 12000000 : 2000000;
  if (Number(response.headers.get('content-length')) > limit) throw new Error('Sefaria response too large.');
  const reader = response.body?.getReader(); if (!reader) throw new Error('Sefaria returned no data.');
  let bytes = 0; const chunks: Uint8Array[] = [];
  try { while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.length; if (bytes > limit) throw new Error('Sefaria response too large.'); chunks.push(value); } }
  finally { await reader.cancel(); }
  const merged = new Uint8Array(bytes); let offset = 0; for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
  const data = JSON.parse(new TextDecoder().decode(merged)); if (data?.error) throw new Error('Sefaria could not resolve this request.'); return data;
}
export async function resolveReference(fetcher: Fetcher, reference: string, title: string) {
  const name = record(await fetcher('/api/name/' + encodeURIComponent(reference) + '?type=ref&limit=1'));
  if (name.is_ref !== true || name.is_book === true || name.index !== title || typeof name.ref !== 'string' || (!name.is_segment && !name.is_section)) throw new Error('Enter an exact segment or section belonging to this work.');
  return name.ref;
}
export async function resolveSectionReference(fetcher: Fetcher, reference: string, title: string) {
  const name = record(await fetcher('/api/name/' + encodeURIComponent(reference) + '?type=ref&limit=1'));
  if (name.is_ref !== true || name.index !== title || typeof name.ref !== 'string' || name.is_section !== true || name.is_range === true) throw new Error('Choose a complete chapter or bottom-level section of this work.');
  return name.ref;
}
export async function getVersions(fetcher: Fetcher, title: string) {
  const value = await fetcher('/api/texts/versions/' + encodeURIComponent(title)); if (!Array.isArray(value)) throw new Error('Invalid edition metadata.');
  return value.map(v => { const item = record(v); return { versionTitle: required(item.versionTitle), language: required(item.language), languageFamilyName: typeof item.languageFamilyName === 'string' ? item.languageFamilyName : item.language === 'he' ? 'hebrew' : item.language === 'en' ? 'english' : String(item.language), license: typeof item.license === 'string' ? item.license : 'Unspecified', versionSource: typeof item.versionSource === 'string' ? item.versionSource : '', isPrimary: item.isPrimary === true, hebrewTitle: typeof item.versionTitleInHebrew === 'string' ? item.versionTitleInHebrew : '', notes: typeof item.versionNotes === 'string' ? item.versionNotes.slice(0, 4000) : '' }; });
}
export const versionHash = async (value: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(b => b.toString(16).padStart(2, '0')).join('');
export async function identifyEditions(workId: string, versions: Awaited<ReturnType<typeof getVersions>>) {
  return Promise.all(versions.map(async edition => ({ ...edition, version_key: 'sefaria:version:' + await versionHash(JSON.stringify([workId, edition.language, edition.versionTitle])) })));
}
export async function fetchExactText(fetcher: Fetcher, reference: string, title: string, edition: Awaited<ReturnType<typeof getVersions>>[number]) {
  const path = '/api/v3/texts/' + encodeURIComponent(reference) + '?version=' + encodeURIComponent(edition.languageFamilyName + '|' + edition.versionTitle) + '&fill_in_missing_segments=0';
  const data = record(await fetcher(path)); const versions = data.versions;
  if (data.ref !== reference || data.indexTitle !== title || !Array.isArray(versions) || versions.length !== 1) throw new Error('Sefaria returned a different reference or work.');
  const version = record(versions[0]); if (version.versionTitle !== edition.versionTitle || version.language !== edition.language) throw new Error('Sefaria returned a different edition.');
  const text = textSegments(version.text).join('\n\n'); if (!text.trim() || text.length > 200000) throw new Error('Passage is empty or too large. Select a smaller reference.');
  const section = data.ref === data.sectionRef && Array.isArray(data.sections) && data.sections.length === Number(data.textDepth) - 1 && Object.keys(record(data.index_offsets_by_depth ?? {})).length === 0;
  const segmentRefs = section && Array.isArray(version.text) && version.text.every(s => typeof s === 'string') ? version.text.map((_, i) => `${reference}${(data.sections as unknown[]).length?':':' '}${i + 1}`) : [];
  return { text, rawSegments: version.text, provenance: { provider: 'sefaria', api_url: 'https://www.sefaria.org' + path, canonical_ref: reference, version_title: edition.versionTitle, language: edition.language, license: version.license ?? edition.license, version_source: version.versionSource ?? edition.versionSource, raw_text: version.text, segment_refs: segmentRefs, next_section: typeof data.next==='string'?data.next:null, previous_section: typeof data.prev==='string'?data.prev:null, retrieved_via: 'texts-v3', interpretation_verified: false } };
}
