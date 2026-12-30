import { describe, expect, it } from 'vitest';
import { browseSources, type ReadingWork } from '../src/domain/source-browser';
import { moveSheetEntry, passageEntries, sheetPointers, sourceSheetHtml, type SourceSheet } from '../src/domain/source-sheets';
import type { SourceHit } from '../src/domain/sources';

const hit = { id: 'he-hit', language: 'he', canonical_ref: 'Fixture 1', version_title: 'Fixture edition', retrieved_text: 'Original unchanged', provenance_metadata: { license: 'CC0', segment_refs: ['Fixture 1:1', 'Fixture 1:2'], raw_text: ['<b>ראשון</b>', '<i>second</i><sup class="footnote-marker">65</sup><i class="footnote">Exact note</i>'] } } as unknown as SourceHit;
const translation = { ...hit, id: 'en-hit', language: 'en' };
const sheet = (): SourceSheet => ({ id: 'sheet', title: 'Learning <together>', introduction: 'Our own question', revision: 1, entries: [{ id: 'entry', reference: 'Fixture 1:2', hit_ids: ['he-hit', 'en-hit'], note: 'Our interpretation', hits: [translation, hit], blocked: false }] });
describe('source sheet integrity and print', () => {
 it('collects exact addressed passages with independent bilingual source IDs', () => { const result = passageEntries(['Fixture 1:1', 'Fixture 1:2'], [hit, translation]); expect(result.map(e => e.reference)).toEqual(['Fixture 1:1', 'Fixture 1:2']); expect(result[0].hit_ids).toEqual(['he-hit', 'en-hit']); expect(result[0].id).not.toBe(result[1].id); });
 it('does not infer a quotation for a forged reference', () => { expect(() => passageEntries(['Fixture 999'], [hit])).toThrow(); });
 it('drops absent translations instead of borrowing a different segment', () => { const partial = { ...translation, provenance_metadata: { segment_refs: ['Fixture 1:2'], raw_text: ['translation'] } }; expect(passageEntries(['Fixture 1:1'], [hit, partial])[0].hit_ids).toEqual(['he-hit']); });
 it('never serializes approved text or injected properties into sheet pointers', () => { const value = sheet().entries[0]; expect(sheetPointers([value])).toEqual([{ id: 'entry', reference: 'Fixture 1:2', hit_ids: ['he-hit', 'en-hit'], note: 'Our interpretation' }]); });
 it('reorders without mutating the original list and bounds both ends', () => { const entries = ['a', 'b', 'c']; expect(moveSheetEntry(entries, 1, -1)).toEqual(['b', 'a', 'c']); expect(entries).toEqual(['a', 'b', 'c']); expect(moveSheetEntry(entries, 0, -1)).toBe(entries); expect(moveSheetEntry(entries, 2, 1)).toBe(entries); });
 it('prints selected text with emphasis, bracketed note markers, exact notes and attribution', () => { const html = sourceSheetHtml(sheet()); expect(html).toContain('<em>second</em>'); expect(html).toContain('[65]'); expect(html).toContain('Exact note'); expect(html).toContain('Fixture edition · CC0 · Sefaria'); expect(html).toContain('Learning &lt;together&gt;'); expect(html).toContain('Our interpretation'); expect(html).not.toContain('ראשון'); expect(html.indexOf('class="hebrew"')).toBeLessThan(html.indexOf('class="english"')); expect(hit.retrieved_text).toBe('Original unchanged'); });
 it('escapes learner input and fallback source text rather than executing markup', () => { const value = sheet(); value.title = '<script>alert(1)</script>'; value.entries[0].note = '<img src=x onerror=alert(1)>'; const html = sourceSheetHtml(value); expect(html).not.toContain('<script>'); expect(html).not.toContain('<img '); expect(html).toContain('&lt;img'); expect(html).toContain("default-src 'none'"); });
 it('refuses printing when even one sheet source is revoked', () => { const value = sheet(); value.entries[0].blocked = true; expect(() => sourceSheetHtml(value)).toThrow('no longer approved'); });
 it('supports print language choices and rejects missing exact addresses', () => { expect(sourceSheetHtml(sheet(), 'HEBREW')).not.toContain('class="english"'); expect(sourceSheetHtml(sheet(), 'ENGLISH')).not.toContain('class="hebrew"'); const value = sheet(); value.entries[0].reference = 'Invented'; expect(() => sourceSheetHtml(value)).toThrow('unavailable'); });
 it('hides edition names in clean print while retaining references, text and footnotes', () => { const value = sheet(), html = sourceSheetHtml(value, 'BOTH', { showEditions: false }); expect(html).not.toContain('Fixture edition'); expect(html).toContain('Fixture 1:2'); expect(html).toContain('CC0 · Sefaria'); expect(html).toContain('Exact note'); expect(value.entries[0].hits[0].version_title).toBe('Fixture edition'); });
 it('clean display options never bypass a revoked-source print check', () => { const value = sheet(); value.entries[0].blocked = true; expect(() => sourceSheetHtml(value, 'ENGLISH', { showEditions: false })).toThrow('no longer approved'); });
});
describe('approved source browser', () => {
 const works: ReadingWork[] = [
  { id: 'g', title: 'Genesis', he_title: 'בראשית', paths: [['Tanakh', 'Torah']], base_titles: [] },
  { id: 'e', title: 'Exodus', he_title: 'שמות', paths: [['Tanakh', 'Torah']] },
  { id: 'r', title: 'Rashi on Genesis', he_title: 'רשי', paths: [['Tanakh', 'Rishonim', 'Rashi']], base_titles: ['Genesis'] },
  { id: 's', title: 'Siftei Chakhamim', he_title: '', paths: [['Tanakh', 'Acharonim']], base_titles: ['Rashi on Genesis'] },
  { id: 'b', title: 'Berakhot', he_title: 'ברכות', paths: [['Talmud', 'Bavli', 'Seder Zeraim']] },
 ];
 it('navigates categories and retains server canonical order within leaves', () => { expect(browseSources(works, [], '', 'ALL').categories.map(c => c.title)).toEqual(['Tanakh', 'Talmud']); expect(browseSources(works, ['Tanakh', 'Torah'], '', 'ALL').works.map(w => w.title)).toEqual(['Genesis', 'Exodus']); });
 it('searches English, Hebrew and categories without truncating to 20 matches', () => { expect(browseSources(works, [], 'בראשית', 'ALL').works[0].id).toBe('g'); expect(browseSources(works, [], 'Bavli', 'ALL').works[0].id).toBe('b'); expect(browseSources(Array(50).fill(works[0]), [], 'Genesis', 'ALL').works).toHaveLength(50); });
 it('separates primary works from commentaries without inventing author approvals', () => { expect(browseSources(works, [], 'Genesis', 'PRIMARY').works.map(w => w.id)).toEqual(['g']); expect(browseSources(works, [], 'Genesis', 'COMMENTARY').works.map(w => w.id)).toEqual(['r']); });
 it('supports exact base relations at multiple commentary depths', () => { expect(browseSources(works, [], '', 'ALL', 'Genesis').works.map(w => w.id)).toEqual(['r']); expect(browseSources(works, [], '', 'ALL', 'Rashi on Genesis').works.map(w => w.id)).toEqual(['s']); });
 it('keeps provider category order when commentary titles precede primary book titles', () => { const scrambled: ReadingWork[] = [{ ...works[2], category_positions: { '["Tanakh","Rishonim"]': 9 } }, { ...works[0], category_positions: { '["Tanakh","Torah"]': 1 } }]; expect(browseSources(scrambled, ['Tanakh'], '', 'ALL').categories.map(c => c.title)).toEqual(['Torah', 'Rishonim']); });
 it('counts a work once per category even if it has multiple catalog paths', () => { expect(browseSources([{ ...works[0], paths: [['Tanakh', 'Torah'], ['Tanakh', 'Other']] }], [], '', 'ALL').categories[0].count).toBe(1); });
});
