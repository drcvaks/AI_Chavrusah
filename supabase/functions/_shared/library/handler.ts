import type { GatewayServices } from '../sources/handler.ts';
import { normalizeCatalog, record, required } from './catalog.ts';
import { fetchExactText, getVersions, identifyEditions, resolveReference, type Fetcher } from './sefaria.ts';
import { fetchReadingNavigation, type ReadingNavigation } from './navigation.ts';
import { contentSections } from './contents.ts';
import { reviewSection } from './review.ts';
import { fetchShortlist, type ShortlistData } from './shortlist.ts';
import { linkReferences } from './links.ts';
const uuid = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
const hash = async (value: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(b => b.toString(16).padStart(2, '0')).join('');
export function createLibraryHandler(services: GatewayServices, provider: Fetcher, shortlistProvider: (title:string)=>Promise<ShortlistData> = fetchShortlist) {
  const navigationCache=new Map<string,{at:number;data:ReadingNavigation}>();
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    try {
      const token = request.headers.get('Authorization'); if (!token?.startsWith('Bearer ')) return json({ error: 'Sign in required.' }, 401);
      const actor = await services.authenticate(token.slice(7)); if (!actor) return json({ error: 'Sign in required.' }, 401);
      if (Number(request.headers.get('content-length')) > 4096) return json({ error: 'Request too large.' }, 413);
      const raw = await request.text(); if (raw.length > 4096) return json({ error: 'Request too large.' }, 413);
      let body; try { body = record(JSON.parse(raw)); } catch { return json({ error: 'Invalid request.' }, 400); }
      const rpc = services.rpc;
      if (body.action === 'sync') {
        await rpc('library_work_server', { p_actor: actor, p_id: null, p_admin_only: true });
        const normalized = normalizeCatalog(await provider('/api/index?include_authors=1'));
        if (normalized.works.length < 100) throw new Error('Sefaria catalog is unexpectedly small; previous data retained.');
        const run = await rpc('library_sync_start', { p_actor: actor, p_categories: normalized.categories });
        try {
          const count = Math.ceil(normalized.works.length / 75);
          for (let i = 0; i < count; i++) await rpc('library_sync_batch', { p_actor: actor, p_run: run, p_sequence: i, p_works: normalized.works.slice(i * 75, (i + 1) * 75) });
          const sync = record(await rpc('library_sync_commit', { p_actor: actor, p_run: run, p_count: count }));
          return json({ sync: { ...sync, new_titles: Array.isArray(sync.new_titles) ? sync.new_titles.slice(0, 50) : [] } });
        } catch (error) { await rpc('library_sync_cancel', { p_actor: actor, p_run: run }).catch(() => {}); throw error; }
      }
      if (!uuid(body.work_id)) return json({ error: 'Select a catalog work.' }, 400);
      const work = record(await rpc('library_work_server', { p_actor: actor, p_id: body.work_id, p_admin_only: ['detail', 'edition_catalog', 'preview', 'review_section', 'shortlist'].includes(String(body.action)) }));
      const title = required(work.title);
      if(body.action==='edition_catalog') {
        await rpc('library_register_editions',{p_actor:actor,p_work:body.work_id,p_editions:await identifyEditions(String(work.id),await getVersions(provider,title))});
        return json({checked:true});
      }
      if(body.action==='shortlist') {
        const args={p_actor:actor,p_work:body.work_id};const cached=await rpc('library_shortlist_snapshot',args);
        if(cached&&body.refresh!=='true')return json({shortlist:cached});
        const data=await shortlistProvider(title);return json({shortlist:await rpc('library_shortlist_snapshot',{...args,p_data:data})});
      }
      if (body.action === 'review_section') return json({ review: await reviewSection(services, provider, actor, work, body) });
      if (body.action === 'detail') {
        let metadata = work.index_metadata;
        if (!metadata || Date.now() - Date.parse(String(work.metadata_fetched_at)) > 7 * 86400000) {
          const fresh = record(await provider('/api/v2/index/' + encodeURIComponent(title)));
          if (fresh.title !== title) throw new Error('Index identity mismatch.');
          metadata = fresh;
          await rpc('library_metadata', { p_actor: actor, p_id: body.work_id, p_metadata: metadata });
        }
        const freshEditions=Date.now()-Date.parse(String(work.editions_checked_at))<7*86400000;
        const [shape, allEditions] = await Promise.all([provider('/api/shape/' + encodeURIComponent(title)),freshEditions?Promise.resolve(null):getVersions(provider, title)]);
        if(allEditions)await rpc('library_register_editions', { p_actor: actor, p_work: body.work_id, p_editions: await identifyEditions(String(work.id), allEditions) });
        const configuration = record(await rpc('library_edition_config', { p_actor: actor, p_work: body.work_id }));
        return json({ metadata, contents: contentSections(shape, record(metadata)), ...configuration });
      }
      if (body.action === 'preview') {
        const configuration = record(await rpc('library_edition_config', { p_actor: actor, p_work: body.work_id }));
        const version = Array.isArray(configuration.editions) ? configuration.editions.find(v => v.version_key === body.version_key) : null;
        if (!version || typeof body.reference !== 'string' || body.reference.length > 300) return json({ error: 'Select an edition and exact sample reference.' }, 400);
        const args = { p_actor: actor, p_work: body.work_id, p_version: version.version_key };
        await rpc('library_preview_permitted', args);
        const reference = await resolveReference(provider, body.reference, title);
        const sample = await fetchExactText(provider, reference, title, version);
        if (sample.text.length > 20000) return json({ error: 'Choose a smaller section for the sample.' }, 400);
        await rpc('library_preview_permitted', args);
        return json({ preview: { reference, text: sample.text, version_title: version.versionTitle, language: version.language, provenance: sample.provenance, purpose: 'ADMIN_REVIEW_ONLY', approved_evidence: false } });
      }
      if (!uuid(body.session_id)) return json({ error: 'Select your learning session.' }, 400);
      const decide = (version = '') => rpc('library_decide', { p_actor: actor, p_session: body.session_id, p_work: body.work_id, p_version: version });
      const initial = record(await decide()); if (initial.allowed !== true) return json({ error: 'Source is outside the currently approved library.', decision: initial }, 403);
      if (body.action === 'versions') return json({ versions: await rpc('library_allowed_editions', { p_actor: actor, p_session: body.session_id, p_work: body.work_id }) });
      if(body.action==='contents') {
        const metadata=work.index_metadata??await provider('/api/v2/index/'+encodeURIComponent(title));
        if(record(metadata).title!==title)throw new Error('Index identity mismatch.');
        const contents=contentSections(await provider('/api/shape/'+encodeURIComponent(title)),record(metadata));
        const after=record(await decide());if(after.allowed!==true)return json({error:'Source is outside the currently approved library.'},403);
        return json({contents});
      }
      if(body.action==='navigation') {
        const editionAccess=()=>rpc('library_allowed_editions',{p_actor:actor,p_session:body.session_id,p_work:body.work_id});
        const editions=await editionAccess();if(!Array.isArray(editions)||!editions.length)return json({error:'No editions are currently approved for this work.'},403);
        const cached=navigationCache.get(title);
        const fresh=!!cached&&Date.now()-cached.at<86400000;
        const data=fresh?cached.data:await fetchReadingNavigation(provider,title);
        const after=record(await decide());if(after.allowed!==true)return json({error:'Source is outside the currently approved library.'},403);
        const remaining=await editionAccess();if(!Array.isArray(remaining)||!remaining.length)return json({error:'No editions are currently approved for this work.'},403);
        if(!fresh){
          if(navigationCache.size>=100)navigationCache.delete(navigationCache.keys().next().value!);
          navigationCache.set(title,{at:Date.now(),data});
        }
        return json({navigation:data});
      }
      if(body.action==='links') {
        if(typeof body.reference!=='string'||body.reference.length>300)return json({error:'Choose an exact reference.'},400);
        const reference=await resolveReference(provider,body.reference,title);
        const links=linkReferences(await provider('/api/links/'+encodeURIComponent(reference)+'?with_text=0&with_sheet_links=0&category=Commentary'));
        const titles=[...new Set(links.map(link=>link.title))];
        if(titles.length>100)throw new Error('Choose a smaller passage to browse its commentaries.');
        const allowed=await rpc('library_link_candidates',{p_actor:actor,p_session:body.session_id,p_titles:titles});
        const after=record(await decide());if(after.allowed!==true)return json({error:'Source is outside the currently approved library.'},403);
        return json({groups:(Array.isArray(allowed)?allowed:[]).map(w=>({...w,references:links.filter(link=>link.title===w.title).filter((link,i,all)=>all.findIndex(x=>x.reference===link.reference&&x.anchor===link.anchor)===i).map(({reference,anchor})=>({reference,anchor}))}))});
      }
      if (body.action !== 'retrieve' || typeof body.reference !== 'string' || body.reference.length > 300 || !body.reference.trim() || typeof body.version_title !== 'string' || body.version_title.length > 1000) return json({ error: 'Select an exact reference and edition.' }, 400);
      const versions = await getVersions(provider, title);
      const edition = versions.find(v => v.versionTitle === body.version_title && v.language === body.language);
      if (!edition) return json({ error: 'Edition unavailable. Reload editions.' }, 400);
      const versionKey = 'sefaria:version:' + await hash(JSON.stringify([work.id, edition.language, edition.versionTitle]));
      const decision = record(await decide(versionKey)); if (decision.allowed !== true) return json({ error: 'Edition is outside the currently approved library.', decision }, 403);
      const reference = await resolveReference(provider, body.reference, title);
      const result = await fetchExactText(provider, reference, title, edition);
      const hit = await rpc('library_publish', { p_actor: actor, p_session: body.session_id, p_work: body.work_id, p_data: { title, canonical_ref: reference, version_key: versionKey, version_title: edition.versionTitle, language: edition.language, text: result.text, provenance: { ...result.provenance, version_policy_key: versionKey }, source_key: 'sefaria:' + await hash(JSON.stringify([reference, versionKey, result.text])) } });
      return json({ hit });
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
      if (['42501', 'PT403'].includes(code)) return json({ error: 'Source or administration access denied under current policy.' }, 403);
      // Provider validation failures expose no text, credentials or raw response bodies.
      return json({ error: error instanceof Error ? error.message : 'Source library unavailable. Please try again.' }, 503);
    }
  };
}
