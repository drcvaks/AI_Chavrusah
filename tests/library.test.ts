import { describe, expect, it, vi } from 'vitest';
import fixture from './fixtures/sefaria-metadata.json';
import { normalizeCatalog, plainText } from '../supabase/functions/_shared/library/catalog';
import { resolveReference, getVersions, fetchExactText } from '../supabase/functions/_shared/library/sefaria';
import { createLibraryHandler } from '../supabase/functions/_shared/library/handler';
import { filteredCategoryCounts, selectionCounts } from '../src/domain/library';
describe('Sefaria catalog and boundaries', () => {
  it('counts only the active approval filter when staging category changes',()=>{
    const category={key:'c',parent_key:null,path:['C'],title:'C',he_title:'',position:0,total:5,approved:2};
    const changes={a:{id:'a',category_keys:['c'],approved:true,next:false},b:{id:'b',category_keys:['c'],approved:false,next:true}};
    expect(filteredCategoryCounts(category,changes,'APPROVED')).toEqual({total:2,checked:1});
    expect(filteredCategoryCounts(category,changes,'UNAPPROVED')).toEqual({total:3,checked:1});
    expect(filteredCategoryCounts(category,changes,'ALL')).toEqual({total:5,checked:2});
  });
  it('checks edition metadata for bulk review without fetching text or creating approvals', async()=>{
    const calls:string[]=[];
    const provider=vi.fn(async()=>fixture.versions);
    const handler=createLibraryHandler({authenticate:async()=>'actor',rpc:async(name,args)=>{calls.push(name);if(name==='library_work_server'){expect(args.p_admin_only).toBe(true);return {id:'40000000-0000-0000-0000-000000000001',title:'Genesis'};}return null;}},provider);
    const response=await handler(new Request('https://local',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({action:'edition_catalog',work_id:'40000000-0000-0000-0000-000000000001'})}));
    expect(response.status).toBe(200);expect(calls).toEqual(['library_work_server','library_register_editions']);expect(provider).toHaveBeenCalledTimes(1);
  });
  it('denies edition catalog discovery for a non-admin before requesting provider metadata',async()=>{
    const provider=vi.fn();const handler=createLibraryHandler({authenticate:async()=>'actor',rpc:async()=>{throw {code:'42501'};}},provider);
    const response=await handler(new Request('https://local',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({action:'edition_catalog',work_id:'40000000-0000-0000-0000-000000000001'})}));expect(response.status).toBe(403);expect(provider).not.toHaveBeenCalled();
  });
  it('normalizes real Hebrew, commentary, complex and Talmud catalog works', () => { const c = normalizeCatalog(fixture.catalog); expect(c.works).toHaveLength(4); expect(c.works.find(w => w.title === 'Genesis')?.he_title).toBe('בראשית'); expect(c.works.find(w => w.title === 'Rashi on Genesis')?.authors).toEqual([{ en: 'Rashi', he: 'רש״י', slug: 'rashi' }]); expect(fixture.indexes.complex.schema.nodes.length).toBeGreaterThan(1); });
  it('preserves empty provider categories without inventing books', () => { const c = normalizeCatalog([...fixture.catalog, { category: 'Empty', heCategory: 'ריק' }]); expect(c.categories.some(x => x.title === 'Empty')).toBe(true); expect(c.works).toHaveLength(4); });
  it('deduplicates exact canonical titles with every category placement', () => { const first = normalizeCatalog(fixture.catalog).works[0]; const c = normalizeCatalog([{ category: 'A', contents: [{ title: first.title }] }, { category: 'B', contents: [{ title: first.title }] }]); expect(c.works).toHaveLength(1); expect(c.works[0].category_keys).toHaveLength(2); });
  it('rejects empty and malformed catalogs', () => { expect(() => normalizeCatalog([])).toThrow(); expect(() => normalizeCatalog([{ category: 'A', contents: [{ heTitle: 'missing canonical' }] }])).toThrow(); });
  it('resolves real Hebrew references to canonical work identities', async () => { expect(await resolveReference(async () => fixture.name, 'בראשית א:א', 'Genesis')).toBe('Genesis 1:1'); await expect(resolveReference(async () => fixture.name, 'בראשית א:א', 'Rashi on Genesis')).rejects.toThrow(); });
  it('retains edition attribution from actual version metadata', async () => { const v = await getVersions(async () => fixture.versions, 'Genesis'); expect(v[0].language).toBe('he'); expect(v[0].license).toBeTruthy(); });
  it('rejects an edition or work substituted by the provider', async () => { const edition = (await getVersions(async () => fixture.versions, 'Genesis'))[0]; await expect(fetchExactText(async () => ({ ref: 'Genesis 1:1', indexTitle: 'Rashi on Genesis', versions: [] }), 'Genesis 1:1', 'Genesis', edition)).rejects.toThrow(); });
  it('removes markup from display text and never injects HTML', () => { expect(plainText('<b>test</b><script>bad()</script><br>next')).toBe('test\nnext'); });
  it('computes mixed category drafts without approving later additions', () => { const category = { key: 'a', approved: 1, total: 3, parent_key: null, path: ['A'], title: 'A', he_title: '', position: 0 }; expect(selectionCounts(category, { x: { id: 'x', category_keys: ['a'], approved: false, next: true } })).toBe(2); });
  it('denies unapproved work before any upstream call', async () => { const fetcher = vi.fn(); const handler = createLibraryHandler({ authenticate: async () => 'actor', rpc: async name => name === 'library_work_server' ? { id: '40000000-0000-0000-0000-000000000001', title: 'Genesis' } : { allowed: false } }, fetcher); const response = await handler(new Request('https://local', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: JSON.stringify({ action: 'retrieve', work_id: '40000000-0000-0000-0000-000000000001', session_id: '40000000-0000-0000-0000-000000000002' }) })); expect(response.status).toBe(403); expect(fetcher).not.toHaveBeenCalled(); });
  it('never fetches catalog for unauthorized synchronization', async () => { const fetcher = vi.fn(); const handler = createLibraryHandler({ authenticate: async () => 'actor', rpc: async () => { throw { code: '42501' }; } }, fetcher); const response = await handler(new Request('https://local', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: '{"action":"sync"}' })); expect(response.status).toBe(403); expect(fetcher).not.toHaveBeenCalled(); });
  it('rejects a forged token before any database/provider access', async () => { const rpc = vi.fn(); const fetcher = vi.fn(); const handler = createLibraryHandler({ authenticate: async () => null, rpc }, fetcher); const response = await handler(new Request('https://local', { method: 'POST', headers: { Authorization: 'Bearer forged' }, body: '{"action":"sync"}' })); expect(response.status).toBe(401); expect(rpc).not.toHaveBeenCalled(); expect(fetcher).not.toHaveBeenCalled(); });
});
