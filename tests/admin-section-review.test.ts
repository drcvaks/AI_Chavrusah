import { describe, expect, it, vi } from 'vitest';
import { createLibraryHandler } from '../supabase/functions/_shared/library/handler';
import { reviewSection, sectionSegments } from '../supabase/functions/_shared/library/review';
import { readableSections } from '../src/domain/library';
const workId = '62000000-0000-0000-0000-000000000001';
const he = { version_key: 'he-fixture', versionTitle: 'Synthetic Hebrew', language: 'he', languageFamilyName: 'hebrew', license: 'Synthetic' };
const en = { version_key: 'en-fixture', versionTitle: 'Synthetic English', language: 'en', languageFamilyName: 'english', license: 'Synthetic' };
const request = { reference: 'Fixture 1', hebrew_version_key: he.version_key, english_version_key: en.version_key };
function setup(before = { 'he-fixture': true, 'en-fixture': true }, after = before) {
  let checks = 0;
  const rpc = vi.fn(async (name: string) => {
    if (name === 'library_edition_config') return { editions: [he, en] };
    if (name === 'library_review_permissions') return ++checks === 1 ? before : after;
    throw new Error('Unexpected RPC');
  });
  const fetcher = vi.fn(async (path: string) => {
    if (path.includes('/api/name/')) return { is_ref: true, is_section: true, is_segment: false, is_range: false, index: 'Fixture', ref: 'Fixture 1' };
    const edition = decodeURIComponent(path).includes(he.versionTitle) ? he : en;
    return { ref: 'Fixture 1', indexTitle: 'Fixture', versions: [{ ...edition, text: edition === he ? ['SYNTHETIC H1', 'SYNTHETIC H2', 'SYNTHETIC H3'] : ['SYNTHETIC E1', '', 'SYNTHETIC E3'] }] };
  });
  return { services: { authenticate: async () => 'admin', rpc }, fetcher, rpc };
}
describe('Whole-section administrator review', () => {
  it('removes formatted prose and footnotes together if access changes during retrieval',async()=>{
    const s=setup(undefined,{'he-fixture':true,'en-fixture':false});
    const provider=async(path:string)=>{const data=await s.fetcher(path);if('versions' in data&&data.versions&&data.versions[0].language==='en')data.versions[0].text=['<i>DENIED PROSE</i><sup class="footnote-marker">65</sup><i class="footnote">DENIED NOTE</i>'];return data;};
    const review=await reviewSection(s.services,provider,'admin',{id:workId,title:'Fixture'},request);
    expect(review.english?.segments).toEqual([]);expect(JSON.stringify(review)).not.toMatch(/DENIED PROSE|DENIED NOTE/);
  });
  it('returns every segment of each selected edition, keeping translation gaps', async () => { const s = setup(); const review = await reviewSection(s.services, s.fetcher, 'admin', { id: workId, title: 'Fixture' }, request); expect(review.hebrew?.segments).toHaveLength(3); expect(review.english?.segments).toEqual([{ number: 1, text: 'SYNTHETIC E1' }, { number: 2, text: '' }, { number: 3, text: 'SYNTHETIC E3' }]); expect(review.approved_evidence).toBe(false); expect(s.rpc.mock.calls.some(([name]) => name === 'library_publish')).toBe(false); });
  it('never fetches a blocked edition and leaves its text out of the response', async () => { const s = setup({ 'he-fixture': true, 'en-fixture': false }); const review = await reviewSection(s.services, s.fetcher, 'admin', { id: workId, title: 'Fixture' }, request); expect(review.english?.segments).toEqual([]); expect(review.english?.error).toContain('blocked'); expect(s.fetcher.mock.calls.filter(([path]) => path.includes('/v3/texts/'))).toHaveLength(1); });
  it('removes a column if an exclusion is added while the two texts load', async () => { const s = setup(undefined, { 'he-fixture': true, 'en-fixture': false }); const review = await reviewSection(s.services, s.fetcher, 'admin', { id: workId, title: 'Fixture' }, request); expect(JSON.stringify(review)).not.toContain('SYNTHETIC E1'); expect(review.hebrew?.segments).toHaveLength(3); });
  it('supports Hebrew-only inspection without choosing a translation', async () => { const s = setup(); const review = await reviewSection(s.services, s.fetcher, 'admin', { id: workId, title: 'Fixture' }, { ...request, english_version_key: null }); expect(review.english).toBeNull(); expect(review.hebrew?.segments).toHaveLength(3); });
  it('does not borrow an edition from the wrong language family', async () => { const s = setup(); await expect(reviewSection(s.services, s.fetcher, 'admin', { id: workId, title: 'Fixture' }, { ...request, english_version_key: he.version_key })).rejects.toThrow('english'); expect(s.fetcher).not.toHaveBeenCalled(); });
  it('keeps the permitted language when the other provider request fails', async () => { const s = setup(); const fetcher = async (path: string) => { if (decodeURIComponent(path).includes(en.versionTitle)) throw new Error('Synthetic missing translation'); return s.fetcher(path); }; const review = await reviewSection(s.services, fetcher, 'admin', { id: workId, title: 'Fixture' }, request); expect(review.hebrew?.segments).toHaveLength(3); expect(review.english?.error).toBe('Synthetic missing translation'); });
  it('rejects a provider response for another work instead of displaying it', async () => { const s = setup(); const fetcher = async (path: string) => path.includes('/api/name/') ? s.fetcher(path) : { ref: 'Fixture 1', indexTitle: 'Other work', versions: [] }; const review = await reviewSection(s.services, fetcher, 'admin', { id: workId, title: 'Fixture' }, request); expect(review.hebrew?.segments).toHaveLength(0); expect(review.hebrew?.error).toContain('different'); });
  it('requires a full section rather than silently expanding a single quotation', async () => { const s = setup(); await expect(reviewSection(s.services, async () => ({ is_ref: true, is_section: false, is_segment: true, index: 'Fixture', ref: 'Fixture 1:1' }), 'admin', { id: workId, title: 'Fixture' }, request)).rejects.toThrow('complete chapter'); });
  it('keeps original numbering and strips markup without rendering HTML', () => { expect(sectionSegments(['<b>A</b>', '', 'C']).map(({number,text})=>({number,text}))).toEqual([{ number: 1, text: 'A' }, { number: 2, text: '' }, { number: 3, text: 'C' }]); expect(sectionSegments(['א&thinsp;ב &#x05D2; &#1491; &amp;lt; &#99999999;'])[0].text).toBe('א\u2009ב ג ד &lt; &#99999999;'); expect(() => sectionSegments([['unexpected nested section']])).toThrow(); });
  it('builds quick navigation from exact bottom-level section identities', () => { const leaf = { reference: 'Work 1:1', sample: 'Work 1:1:1', label: 'verse 1', segments: 3, children: [] }; expect(readableSections([{ ...leaf, reference: 'Work 1', children: [leaf] }])).toEqual([leaf]); });
  it('rejects ordinary users before fetching section metadata or text', async () => { const provider = vi.fn(); const handler = createLibraryHandler({ authenticate: async () => 'learner', rpc: async () => { throw { code: '42501' }; } }, provider); const response = await handler(new Request('https://local', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: JSON.stringify({ action: 'review_section', work_id: workId, ...request }) })); expect(response.status).toBe(403); expect(provider).not.toHaveBeenCalled(); });
});
