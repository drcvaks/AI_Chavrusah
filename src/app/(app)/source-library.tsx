import { Redirect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useAuth } from '../../providers/AuthProvider';
import { categorySelection, libraryOverview, libraryPage, saveLibrary, syncLibrary, treeWorks } from '../../services/library';
import { selectionCounts, type DraftSelection, type LibraryCategory, type LibraryOverview, type LibraryPage, type LibraryStatus, type LibraryWork } from '../../domain/library';
import { Button, Card, colors, Eyebrow, Field, Heading, Notice, Paragraph, Screen } from '../../components/ui';
import { Choice, SectionTitle } from '../../components/learning-ui';
import { LibraryInspector } from '../../components/LibraryInspector';
import { messageOf } from '../../services/auth/controller';

export default function SourceLibrary() {
  const { isAdmin, keepAdminScreen } = useAuth(); const { width, height } = useWindowDimensions(); const wide = width >= 1000;
  const [overview, setOverview] = useState<LibraryOverview | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [branches, setBranches] = useState<Record<string, LibraryPage>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const generation = useRef(0);
  const [query, setQuery] = useState(''); const [status, setStatus] = useState<LibraryStatus>('ALL'); const [offset, setOffset] = useState(0);
  const [results, setResults] = useState<LibraryPage | null>(null); const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<LibraryWork | null>(null); const [mobileDetail, setMobileDetail] = useState(false);
  const [changes, setChanges] = useState<Record<string, DraftSelection>>({}); const [editionDirty, setEditionDirty] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null); const [reload, setReload] = useState(0);
  const dirty = Object.keys(changes).length; const searching = !!query.trim() || status !== 'ALL';
  const reportDirty = useCallback((value: boolean) => setEditionDirty(value), []);
  useEffect(() => { let active = true; if (isAdmin) void libraryOverview().then(data => { if (active) setOverview(data); }).catch(e => { if (active) setError(messageOf(e)); }); return () => { active = false; }; }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin || !searching) return; let active = true;
    const timer = setTimeout(() => { setLoading(true); void libraryPage(query.trim(), null, status, offset).then(data => { if (active) setResults(data); }).catch(e => { if (active) setError(messageOf(e)); }).finally(() => { if (active) setLoading(false); }); }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [isAdmin, searching, query, status, offset, reload]);
  async function act(operation: () => Promise<void>) { setBusy(true); setError(null); setNotice(null); try { await operation(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } }
  async function refresh() {
    const currentGeneration = ++generation.current;
    const [next, pages] = await Promise.all([libraryOverview(), Promise.all(Object.keys(expanded).filter(key => expanded[key]).map(async key => [key, await treeWorks(key)] as const))]);
    if (generation.current === currentGeneration) { setOverview(next); setBranches(Object.fromEntries(pages)); const updated = pages.flatMap(([, page]) => page.works).find(work => work.id === selected?.id); if (updated) setSelected(updated); setReload(x => x + 1); }
  }
  async function expand(category: LibraryCategory) {
    const next = !expanded[category.key]; setExpanded(current => ({ ...current, [category.key]: next }));
    if (next && !branches[category.key]) {
      const current = generation.current; setPending(p => ({ ...p, [category.key]: true }));
      try { const page = await treeWorks(category.key); if (current === generation.current) setBranches(p => ({ ...p, [category.key]: page })); }
      catch (e) { setError(messageOf(e)); } finally { setPending(p => ({ ...p, [category.key]: false })); }
    }
  }
  function select(work: LibraryWork) {
    if (editionDirty && selected?.id !== work.id) { setError('Save or discard the edition choices before selecting another work.'); return; }
    setSelected(work); setMobileDetail(true); setError(null);
  }
  function toggle(work: LibraryWork) {
    const next = !(changes[work.id]?.next ?? work.approved);
    setChanges(previous => { const copy = { ...previous }; if (next === work.approved) delete copy[work.id]; else copy[work.id] = { id: work.id, approved: work.approved, category_keys: work.category_keys, next }; return copy; });
  }
  async function bulk(category: LibraryCategory, next: boolean) {
    const works = await categorySelection(category.key);
    setChanges(previous => { const copy = { ...previous }; for (const work of works) { if (work.approved === next) delete copy[work.id]; else copy[work.id] = { ...work, next }; } return copy; });
    setNotice(`${works.length} current works staged for ${next ? 'approval' : 'removal'}. Save work selections to apply. Editions are chosen separately for each work.`);
  }
  function workRow(work: LibraryWork) {
    const approved = changes[work.id]?.next ?? work.approved;
    return <View key={work.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 8, marginLeft: 12, borderRadius: 8, backgroundColor: selected?.id === work.id ? '#E9EFEB' : colors.white }}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`Approve ${work.title}`} aria-checked={approved} aria-disabled={busy || editionDirty} accessibilityState={{ checked: approved, disabled: busy || editionDirty }} disabled={busy || editionDirty} onPress={() => toggle(work)} style={{ padding: 8 }}><Text style={{ color: colors.ink, fontSize: 21 }}>{approved ? '☑' : '☐'}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Inspect ${work.title}`} disabled={busy} onPress={() => select(work)} style={{ flex: 1, paddingVertical: 8 }}>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: selected?.id === work.id ? '700' : '500' }}>{work.title}</Text><Text style={{ color: colors.muted, fontSize: 14 }}>{work.he_title}</Text>
        {work.excluded && <Text style={{ color: colors.error }}>Globally excluded</Text>}
      </Pressable>
    </View>;
  }
  function categoryNode(category: LibraryCategory, depth = 0): React.ReactNode {
    const count = selectionCounts(category, changes); const checked = category.total && count === category.total ? true : count > 0 ? 'mixed' : false;
    const open = !!expanded[category.key]; const page = branches[category.key];
    return <View key={category.key} style={{ marginLeft: depth ? 12 : 0, gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', paddingVertical: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${open ? 'Collapse' : 'Expand'} ${category.path.join(' / ')}`} disabled={busy} onPress={() => { void expand(category); }} style={{ padding: 8, minWidth: 32 }}><Text style={{ color: colors.ink, fontSize: 17 }}>{open ? '▾' : '▸'}</Text></Pressable>
        <Pressable accessibilityRole="checkbox" accessibilityLabel={`Approve category ${category.path.join(' / ')}`} aria-checked={checked} aria-disabled={busy || editionDirty} accessibilityState={{ checked, disabled: busy || editionDirty }} disabled={busy || editionDirty} onPress={() => { void act(() => bulk(category, checked !== true)); }} style={{ padding: 5 }}><Text style={{ color: colors.ink, fontSize: 21 }}>{checked === true ? '☑' : checked === 'mixed' ? '▣' : '☐'}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Browse ${category.path.join(' / ')}`} disabled={busy} onPress={() => { void expand(category); }} style={{ flex: 1, paddingVertical: 6 }}><Text style={{ color: colors.ink, fontWeight: '600' }}>{category.title}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{category.he_title} · {count}/{category.total}</Text></Pressable>
      </View>
      {open && <View style={{ borderLeftWidth: 1, borderColor: colors.line, marginLeft: 12 }}>
        {overview?.categories.filter(c => c.parent_key === category.key).map(c => categoryNode(c, depth + 1))}
        {pending[category.key] && <Paragraph>Loading works…</Paragraph>}
        {page?.works.map(workRow)}
        {page && page.works.length < page.total && <Button title={`More works in ${category.title}`} secondary disabled={busy} onPress={() => { void act(async () => { const next = await treeWorks(category.key, page.works.length); setBranches(p => ({ ...p, [category.key]: { ...next, works: [...page.works, ...next.works] } })); }); }} />}
      </View>}
    </View>;
  }
  if (!keepAdminScreen) return <Redirect href="/" />;
  const panelHeight = Math.max(460, height - 280);
  return <Screen maxWidth={1480}>
    <View style={{ gap: 8 }}><Eyebrow>GLOBAL ADMIN · SEFARIA</Eyebrow><Heading>Source Library</Heading><Paragraph>Browse on the left. Select a work to inspect its contents, sample editions, and choose the Hebrew texts and translations available to learners.</Paragraph></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>{overview?.approved ?? 0} / {overview?.total ?? 0} works approved · {dirty} unsaved work changes</Text>
      <Button title="Save work selections" disabled={busy || !dirty || editionDirty || !overview} onPress={() => { void act(async () => { await saveLibrary(overview!.revision, Object.values(changes).map(c => ({ id: c.id, approved: c.next }))); if (selected) setSelected({ ...selected, approved: changes[selected.id]?.next ?? selected.approved }); setChanges({}); await refresh(); setNotice('Work selections saved. Choose allowed editions in the preview panel.'); }); }} />
      <Button title="Reload library" secondary disabled={busy || editionDirty} onPress={() => { void act(async () => { await refresh(); setChanges({}); }); }} />
      <Button title="Synchronize catalog" secondary disabled={busy || !!dirty || editionDirty} onPress={() => { void act(async () => { const result = await syncLibrary(); await refresh(); setNotice(`Synchronized ${result.work_count} works. ${result.new_count} new works remain unapproved.`); }); }} />
    </View>
    {error && <Notice error>{error}</Notice>}{notice && <Notice>{notice}</Notice>}
    {!wide && selected && <Button title={mobileDetail ? 'Back to library browser' : `Show ${selected.title}`} secondary onPress={() => setMobileDetail(x => !x)} />}
    <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: 20 }}>
      {(wide || !mobileDetail || !selected) && <Card style={{ width: wide ? 360 : '100%', padding: 16, gap: 12 }}>
        <SectionTitle>Browse library</SectionTitle><Field label="Search Hebrew or English title" value={query} editable={!busy} onChangeText={value => { setQuery(value); setOffset(0); }} maxLength={200} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['ALL', 'APPROVED', 'UNAPPROVED', 'REVIEW'] as const).map(value => <Choice key={value} label={value === 'REVIEW' ? 'Needs review' : value.toLowerCase()} selected={status === value} disabled={busy} onPress={() => { setStatus(value); setOffset(0); }} />)}</View>
        {searching && <Button title="Back to category tree" secondary onPress={() => { setQuery(''); setStatus('ALL'); setOffset(0); }} />}
        <ScrollView nestedScrollEnabled style={{ maxHeight: wide ? panelHeight : 520 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 }}>
          {searching ? <>{loading && <Paragraph>Searching…</Paragraph>}<Paragraph>{results?.total ?? 0} matching works</Paragraph>{results?.works.map(workRow)}
            <Button title="Previous matches" secondary disabled={loading || offset === 0} onPress={() => setOffset(x => Math.max(0, x - 40))} /><Button title="Next matches" secondary disabled={loading || offset + 40 >= (results?.total ?? 0)} onPress={() => setOffset(x => x + 40)} /></>
            : overview?.categories.filter(c => !c.parent_key).map(c => categoryNode(c))}
        </ScrollView>
      </Card>}
      {(wide || mobileDetail) && <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', minWidth: 0 }}>
        <ScrollView nestedScrollEnabled style={wide ? { maxHeight: panelHeight + 240 } : undefined} contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
          {selected ? <LibraryInspector key={selected.id} work={selected} categories={overview?.categories ?? []} policyRevision={overview?.revision ?? 0} blocked={!!dirty || busy} onSaved={async () => { await refresh(); setNotice('Edition choices saved. Learners can use only the allowed editions.'); }} onDirty={reportDirty} onReview={() => setChanges(previous => ({ ...previous, [selected.id]: { id: selected.id, approved: false, category_keys: selected.category_keys, next: false } }))} /> : <Card><SectionTitle>Select a work</SectionTitle><Paragraph>Expand Tanakh → Torah to see Genesis, Exodus, Leviticus, Numbers and Deuteronomy. Select a name to show its preview here. Checkboxes control work approval; edition choices are saved separately.</Paragraph></Card>}
        </ScrollView>
      </View>}
    </View>
  </Screen>;
}
