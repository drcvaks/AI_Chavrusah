import { Redirect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../providers/AuthProvider';
import { categorySelection, inspectWork, libraryOverview, libraryPage, saveLibrary, syncLibrary } from '../../services/library';
import { selectionCounts, type DraftSelection, type LibraryOverview, type LibraryPage, type LibraryStatus, type LibraryWork } from '../../domain/library';
import { plainText } from '../../../supabase/functions/_shared/library/catalog';
import { Button, Card, colors, Eyebrow, Field, Heading, Notice, Paragraph, Screen } from '../../components/ui';
import { Choice, SectionTitle } from '../../components/learning-ui';
import { messageOf } from '../../services/auth/controller';
function names(value: unknown): string { return Array.isArray(value) ? value.map(x => typeof x === 'string' ? x : x && typeof x === 'object' ? [x.en, x.he].filter(Boolean).join(' · ') : '').filter(Boolean).join(', ') : ''; }
function structure(value: unknown, depth = 0): string[] { if (!value || typeof value !== 'object' || depth > 12) return []; const node = value as Record<string, unknown>; return [`${'  '.repeat(depth)}${node.title || node.key || (node.default ? 'Main text' : '')}${Array.isArray(node.sectionNames) ? ': ' + node.sectionNames.join(' → ') : ''}`, ...(Array.isArray(node.nodes) ? node.nodes.flatMap(child => structure(child, depth + 1)) : [])]; }
export default function SourceLibrary() {
  const { isAdmin } = useAuth(); const [overview, setOverview] = useState<LibraryOverview | null>(null); const [page, setPage] = useState<LibraryPage | null>(null);
  const [query, setQuery] = useState(''); const [category, setCategory] = useState<string | null>(null); const [status, setStatus] = useState<LibraryStatus>('ALL'); const [offset, setOffset] = useState(0);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({}); const [changes, setChanges] = useState<Record<string, DraftSelection>>({});
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(false); const [reload, setReload] = useState(0); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ work: LibraryWork; metadata: Record<string, unknown> } | null>(null);
  const loadOverview = useCallback(async () => { const value = await libraryOverview(); setOverview(value); return value; }, []);
  useEffect(() => { let active = true; if (isAdmin) void libraryOverview().then(value => { if (active) setOverview(value); }).catch(e => { if (active) setError(messageOf(e)); }); return () => { active = false; }; }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin) return; let active = true;
    const timer = setTimeout(() => { setLoading(true); void libraryPage(query.trim(), category, status, offset).then(data => { if (active) setPage(previous => !previous || data.revision >= previous.revision ? data : previous); }).catch(e => { if (active) setError(messageOf(e)); }).finally(() => { if (active) setLoading(false); }); }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [isAdmin, query, category, status, offset, reload]);
  const visibleCategories = useMemo(() => overview?.categories.filter(c => c.path.slice(0, -1).every((_, i) => expanded[JSON.stringify(c.path.slice(0, i + 1))])) ?? [], [overview, expanded]);
  const dirty = Object.keys(changes).length;
  async function act(fn: () => Promise<void>) { setBusy(true); setError(null); setNotice(null); try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } }
  function toggle(work: LibraryWork) { const next = !(changes[work.id]?.next ?? work.approved); setChanges(previous => { const result = { ...previous }; if (next === work.approved) delete result[work.id]; else result[work.id] = { id: work.id, approved: work.approved, category_keys: work.category_keys, next }; return result; }); }
  async function bulk(key: string, next: boolean) { const selected = await categorySelection(key); setChanges(previous => { const result = { ...previous }; for (const work of selected) { if (work.approved === next) delete result[work.id]; else result[work.id] = { ...work, next }; } return result; }); setNotice(`${selected.length} current works in this category selected for ${next ? 'approval' : 'removal'}. Save to apply. Future works are not included.`); }
  if (!isAdmin) return <Redirect href="/" />;
  return <Screen><Eyebrow>GLOBAL ADMIN · SEFARIA</Eyebrow><Heading>Source Library</Heading>
    <Paragraph>Choose the works available to learning. Everything starts unapproved. Category selections include only the works currently in the catalog; new additions require your review.</Paragraph>
    <Card><SectionTitle>{overview?.approved ?? 0} approved / {overview?.total ?? 0} works</SectionTitle>
      <Paragraph>{overview?.sync ? `Catalog synced ${new Date(overview.sync.synced_at).toLocaleString()} · ${overview.sync.new_count} discovered · ${overview.sync.removed_count} unavailable` : 'No catalog imported yet.'}</Paragraph>
      <Button title={busy ? 'Working…' : 'Synchronize Sefaria catalog'} disabled={busy || !!dirty} secondary onPress={() => { void act(async () => { const result = await syncLibrary(); await loadOverview(); setReload(x => x + 1); setNotice(`Catalog synchronized: ${result.work_count} works, ${result.new_count} newly discovered, ${result.removed_count} unavailable. New works remain unapproved.`); }); }} />
      <Paragraph>{dirty} unsaved selection changes. Approval counts and filters reflect saved decisions; tree counts include your draft.</Paragraph>
      <Button title="Save library selections" disabled={busy || !dirty || !overview} onPress={() => { void act(async () => { await saveLibrary(overview!.revision, Object.values(changes).map(c => ({ id: c.id, approved: c.next }))); const [nextOverview, nextPage] = await Promise.all([libraryOverview(), libraryPage(query.trim(), category, status, offset)]); setOverview(nextOverview); setPage(nextPage); setChanges({}); setReload(x => x + 1); setNotice('Library selections saved. Current policy applies to new and saved passages.'); }); }} />
      <Button title="Discard draft and reload" secondary disabled={busy} onPress={() => { void act(async () => { await loadOverview(); setChanges({}); setDetail(null); setReload(x => x + 1); }); }} />
    </Card>
    {error && <Notice error>{error}</Notice>}{notice && <Notice>{notice}</Notice>}
    <Card><SectionTitle>Browse categories</SectionTitle><Button title="All categories" secondary disabled={busy} onPress={() => { setCategory(null); setOffset(0); }} />
      {visibleCategories.map(c => { const count = selectionCounts(c, changes); const checked = count === c.total && c.total > 0 ? true : count > 0 ? 'mixed' : false; return <View key={c.key} style={{ marginLeft: Math.min((c.path.length - 1) * 12, 72), gap: 6, borderLeftWidth: 1, borderColor: colors.line, paddingLeft: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${expanded[c.key] ? 'Collapse' : 'Expand'} ${c.title}`} onPress={() => setExpanded(x => ({ ...x, [c.key]: !x[c.key] }))} style={{ minWidth: 40, minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.ink }}>{expanded[c.key] ? '▾' : '▸'}</Text></Pressable>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={`Approve category ${c.path.join(' / ')}`} accessibilityState={{ checked, disabled: busy }} disabled={busy} onPress={() => { void act(() => bulk(c.key, checked !== true)); }} style={{ minWidth: 32, minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.ink, fontSize: 21 }}>{checked === true ? '☑' : checked === 'mixed' ? '▣' : '☐'}</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Browse ${c.path.join(' / ')}`} disabled={busy} onPress={() => { setCategory(c.key); setOffset(0); }} style={{ flex: 1, paddingVertical: 10 }}><Text style={{ color: colors.ink, fontWeight: category === c.key ? '700' : '400' }}>{c.title}{c.he_title ? ` · ${c.he_title}` : ''}{`\n`}{count} / {c.total} approved</Text></Pressable>
        </View>
      </View>; })}
    </Card>
    <Card><SectionTitle>Find a sefer</SectionTitle><Paragraph>{category ? JSON.parse(category).join(' / ') : 'Entire catalog'}</Paragraph>
      <Field label="Search Hebrew or English title" value={query} editable={!busy} onChangeText={text => { setQuery(text); setOffset(0); }} maxLength={200} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['ALL', 'APPROVED', 'UNAPPROVED', 'REVIEW'] as const).map(value => <Choice key={value} label={value === 'REVIEW' ? 'Needs review' : value.toLowerCase()} selected={status === value} disabled={busy} onPress={() => { setStatus(value); setOffset(0); }} />)}</View>
      <Paragraph>{loading ? 'Searching catalog…' : `${page?.total ?? 0} matching works · showing ${page?.works.length ? offset + 1 : 0}–${offset + (page?.works.length ?? 0)}`}</Paragraph>
    </Card>
    {page?.works.map(work => <Card key={work.id}><Choice label={`Approve ${work.title}`} selected={changes[work.id]?.next ?? work.approved} disabled={busy || loading} onPress={() => toggle(work)} />
      <SectionTitle>{work.title}</SectionTitle><Paragraph>{work.he_title}{`\n`}{work.paths.map(p => p.join(' / ')).join('\n')}</Paragraph>
      <Paragraph>{work.approved ? 'APPROVED' : work.current_approval_id ? 'UNAPPROVED' : 'UNAPPROVED · NEEDS REVIEW'}{work.excluded ? ' · BLOCKED BY EXCLUSION' : ''}{changes[work.id] ? ` · unsaved ${changes[work.id].next ? 'approval' : 'removal'}` : ''}</Paragraph>
      <Paragraph>{plainText(String(work.metadata.enShortDesc ?? ''))}</Paragraph>
      <Button title={`Inspect ${work.title}`} secondary disabled={busy} onPress={() => { void act(async () => { setDetail({ work, metadata: await inspectWork(work.id) }); }); }} />
      {!work.current_approval_id && !work.approved && <Button title={`Mark ${work.title} reviewed without approval`} secondary disabled={busy} onPress={() => setChanges(previous => ({ ...previous, [work.id]: { id: work.id, approved: false, category_keys: work.category_keys, next: false } }))} />}
    </Card>)}
    <View style={{ flexDirection: 'row', gap: 12 }}><Button title="Previous works" secondary disabled={busy || loading || offset === 0} onPress={() => setOffset(x => Math.max(0, x - 40))} /><Button title="Next works" secondary disabled={busy || loading || offset + 40 >= (page?.total ?? 0)} onPress={() => setOffset(x => x + 40)} /></View>
    <Modal visible={!!detail} animationType="slide" onRequestClose={() => setDetail(null)}>{detail && <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 50, backgroundColor: colors.paper }}><Card><Button title="Close metadata" secondary onPress={() => setDetail(null)} /><SectionTitle>Metadata: {detail.work.title}</SectionTitle><Paragraph>{detail.work.he_title}{`\n`}Authors: {names(detail.metadata.authors ?? detail.work.authors) || 'Not supplied by Sefaria'}{`\n`}Base works: {names(detail.metadata.base_text_titles) || 'None listed'}</Paragraph>
      <Paragraph>{plainText(String(detail.metadata.enDesc ?? detail.metadata.enShortDesc ?? 'No description supplied.'))}</Paragraph>
      <SectionTitle>Structure</SectionTitle><Text selectable style={{ color: colors.ink, fontSize: 15, lineHeight: 25 }}>{structure(detail.metadata.schema).join('\n')}</Text>
      <Paragraph>Other titles: {names(detail.metadata.titleVariants)}{`\n`}{names(detail.metadata.heTitleVariants)}</Paragraph>
      <Paragraph>Advanced exclusion controls can use this exact work key:</Paragraph><Text selectable style={{ color: colors.ink }}>sefaria:work:{detail.work.id}</Text>
    </Card></ScrollView>}</Modal>
  </Screen>;
}
