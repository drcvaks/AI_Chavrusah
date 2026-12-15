import { describe, expect, it, vi } from 'vitest';
import shapes from './fixtures/sefaria-contents.json';
import metadata from './fixtures/sefaria-metadata.json';
import { contentSections } from '../supabase/functions/_shared/library/contents';
import { createLibraryHandler } from '../supabase/functions/_shared/library/handler';
import { getVersions } from '../supabase/functions/_shared/library/sefaria';
import { preferredEdition } from '../src/domain/library';
describe('Contents and explicit edition access', () => {
  it('shows all 50 Genesis chapters with real verse counts', () => { const chapters = contentSections(shapes.Genesis, metadata.indexes.genesis); expect(chapters).toHaveLength(50); expect(chapters[0]).toMatchObject({ reference: 'Genesis 1', sample: 'Genesis 1:1', segments: 31 }); });
  it('preserves Talmud side offsets instead of shifting empty leading pages', () => { const pages = contentSections(shapes.Chullin, { title: 'Chullin', schema: { title: 'Chullin', addressTypes: ['Talmud', 'Integer'] } }); expect(pages[0].reference).toBe('Chullin 2a'); expect(pages.find(p => p.reference === 'Chullin 57a')?.sample).toBe('Chullin 57a:1'); });
  it('shows actual complex named sections and their sample references', () => { const sections = contentSections(shapes['Pesach Haggadah'], metadata.indexes.complex); expect(sections.find(p => p.reference === 'Pesach Haggadah, Kadesh')).toMatchObject({ sample: 'Pesach Haggadah, Kadesh 1', segments: 13 }); expect(sections.length).toBeGreaterThan(20); });
  it('descends into commentary chapters and verses without inventing references', () => { const parts = contentSections([{ title: 'Rashi on Genesis', book: 'Rashi on Genesis', chapters: [[2, 3]] }], metadata.indexes.rashi); expect(parts[0].children[0].sample).toBe('Rashi on Genesis 1:1:1'); });
  it('chooses the explicit Hebrew default first and English when no Hebrew default exists', () => { const common = { versionTitle: 'fixture', language: 'he', license: '', versionSource: '' }; const english = { ...common, languageFamilyName: 'english', preferred: true }; const hebrew = { ...common, languageFamilyName: 'hebrew', preferred: true }; expect(preferredEdition([english, hebrew])).toBe(hebrew); expect(preferredEdition([english, { ...hebrew, preferred: false }])).toBe(english); expect(preferredEdition([])).toBeNull(); });
  it('blocks an unselected edition before any provider text call', async () => {
    const provider = vi.fn(async (path: string) => { if (path.includes('/v3/texts/')) throw new Error('Text must not be fetched'); return metadata.versions; });
    const handler = createLibraryHandler({ authenticate: async () => 'admin', rpc: async (name, args) => name === 'library_work_server' ? { id: '62000000-0000-0000-0000-000000000001', title: 'Genesis' } : { allowed: !args.p_version } }, provider);
    const version = (await getVersions(async () => metadata.versions, 'Genesis'))[0];
    const response = await handler(new Request('https://local', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: JSON.stringify({ action: 'retrieve', work_id: '62000000-0000-0000-0000-000000000001', session_id: '61000000-0000-0000-0000-000000000001', reference: 'Genesis 1:1', version_title: version.versionTitle, language: version.language }) }));
    expect(response.status).toBe(403); expect(provider.mock.calls.every(([path]) => !String(path).includes('/v3/texts/'))).toBe(true);
  });
  it('does not return an administrator sample if policy changes while fetching', async () => {
    const edition = (await getVersions(async () => metadata.versions, 'Genesis'))[0]; let decisions = 0;
    const rpc = vi.fn(async (name: string) => {
      if (name === 'library_work_server') return { id: '62000000-0000-0000-0000-000000000001', title: 'Genesis' };
      if (name === 'library_edition_config') return { editions: [{ ...edition, version_key: 'fixture' }] };
      if (name === 'library_preview_permitted') { if (++decisions > 1) throw { code: 'PT403' }; return true; }
      throw new Error('Unexpected RPC');
    });
    const handler = createLibraryHandler({ authenticate: async () => 'admin', rpc }, async path => path.includes('/api/name/') ? metadata.name : { indexTitle: 'Genesis', ref: 'Genesis 1:1', versions: [{ ...edition, text: 'SYNTHETIC SAMPLE ONLY' }] });
    const response = await handler(new Request('https://local', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: JSON.stringify({ action: 'preview', work_id: '62000000-0000-0000-0000-000000000001', reference: 'Genesis 1:1', version_key: 'fixture' }) }));
    expect(response.status).toBe(403); expect(await response.text()).not.toContain('SYNTHETIC SAMPLE ONLY'); expect(rpc.mock.calls.some(([name]) => name === 'library_publish')).toBe(false);
  });
});
