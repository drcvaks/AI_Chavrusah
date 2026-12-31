import { useContentDimensions } from '../../components/ContentViewport';
import { Redirect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../providers/AuthProvider';
import { categorySelection, getLibraryWork, libraryOverview, libraryPage, saveLibrary, syncLibrary, treeWorks } from '../../services/library';
import { filteredCategoryCounts, type DraftSelection, type LibraryCategory, type LibraryOverview, type LibraryPage, type LibraryStatus, type LibraryWork } from '../../domain/library';
import { Card, colors, CompactButton, Notice, Paragraph, Screen } from '../../components/ui';
import { LibraryInspector } from '../../components/LibraryInspector';
import { messageOf } from '../../services/auth/controller';
import { EditionIndexPanel } from '../../components/EditionIndexPanel';

function CheckboxGlyph({ state }: { state: boolean | 'mixed' }) {
  const filled = state === true || state === 'mixed';
  return (
    <View
      style={{
        width: 19,
        height: 19,
        borderRadius: 5,
        borderWidth: 1.5,
        borderColor: filled ? colors.ink : colors.lineStrong,
        backgroundColor: filled ? colors.ink : colors.white,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.white, fontSize: 11, fontWeight: '800', lineHeight: 13 }}>
        {state === true ? '✓' : state === 'mixed' ? '−' : ''}
      </Text>
    </View>
  );
}

export default function SourceLibrary() {
  const { isAdmin, keepAdminScreen } = useAuth();
  const { width, height } = useContentDimensions();
  const wide = width >= 980;

  const [overview, setOverview] = useState<LibraryOverview | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [branches, setBranches] = useState<Record<string, LibraryPage>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const generation = useRef(0);
  const branchRequests = useRef(new Set<string>());
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<LibraryStatus>('ALL');
  const [offset, setOffset] = useState(0);
  const [results, setResults] = useState<LibraryPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<LibraryWork | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [catalogSize, setCatalogSize] = useState<'normal' | 'wide' | 'full'>('normal');
  const [changes, setChanges] = useState<Record<string, DraftSelection>>({});
  const [editionDirty, setEditionDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const dirty = Object.keys(changes).length;
  const searching = !!query.trim() || status === 'REVIEW';
  const reportDirty = useCallback((value: boolean) => setEditionDirty(value), []);

  useEffect(() => {
    let active = true;
    if (isAdmin) {
      void libraryOverview()
        .then(data => { if (active) setOverview(data); })
        .catch(e => { if (active) setError(messageOf(e)); });
    }
    return () => { active = false; };
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || !searching) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      void libraryPage(query.trim(), null, status, offset)
        .then(data => { if (active) setResults(data); })
        .catch(e => { if (active) setError(messageOf(e)); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [isAdmin, searching, query, status, offset, reload]);

  useEffect(() => {
    if (!isAdmin || searching) return;
    const current = generation.current;
    for (const category of Object.keys(expanded).filter(key => expanded[key])) {
      const key = `${status}:${category}`;
      const request = `${current}:${key}`;
      if (branches[key] || branchRequests.current.has(request)) continue;
      branchRequests.current.add(request);
      setPending(p => ({ ...p, [key]: true }));
      void treeWorks(category, 0, status)
        .then(page => { if (current === generation.current) setBranches(p => ({ ...p, [key]: page })); })
        .catch(e => { if (current === generation.current) setError(messageOf(e)); })
        .finally(() => {
          branchRequests.current.delete(request);
          if (current === generation.current) setPending(p => ({ ...p, [key]: false }));
        });
    }
  }, [isAdmin, searching, expanded, branches, status]);

  async function act(operation: () => Promise<void>) {
    setBusy(true); setError(null); setNotice(null);
    try { await operation(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  }

  async function refresh() {
    const currentGeneration = ++generation.current;
    setPending({});
    const [next, pages, updated] = await Promise.all([
      libraryOverview(),
      Promise.all(Object.keys(expanded).filter(key => expanded[key]).map(async key => [`${status}:${key}`, await treeWorks(key, 0, status)] as const)),
      selected ? getLibraryWork(selected.id) : Promise.resolve(null),
    ]);
    if (generation.current === currentGeneration) {
      setOverview(next);
      setBranches(Object.fromEntries(pages));
      if (selected) setSelected(updated);
      setReload(x => x + 1);
    }
  }

  async function expand(category: LibraryCategory) {
    setExpanded(current => ({ ...current, [category.key]: !current[category.key] }));
  }

  function select(work: LibraryWork) {
    if (editionDirty && selected?.id !== work.id) {
      setError('Save or discard the edition choices before selecting another work.');
      return;
    }
    setSelected(work);
    setMobileDetail(true);
    if (catalogSize === 'full') setCatalogSize('normal');
    setError(null);
  }

  function toggle(work: LibraryWork) {
    const next = !(changes[work.id]?.next ?? work.approved);
    setChanges(previous => {
      const copy = { ...previous };
      if (next === work.approved) delete copy[work.id];
      else copy[work.id] = { id: work.id, approved: work.approved, category_keys: work.category_keys, next };
      return copy;
    });
  }

  async function bulk(category: LibraryCategory, next: boolean) {
    const works = (await categorySelection(category.key)).filter(w =>
      status === 'APPROVED' ? w.approved : status === 'UNAPPROVED' ? !w.approved : true,
    );
    setChanges(previous => {
      const copy = { ...previous };
      for (const work of works) {
        if (work.approved === next) delete copy[work.id];
        else copy[work.id] = { ...work, next };
      }
      return copy;
    });
    setNotice(`${works.length} works staged for ${next ? 'approval' : 'removal'}. Click Save selections to apply.`);
  }

  function workRow(work: LibraryWork) {
    const approved = changes[work.id]?.next ?? work.approved;
    const isSelected = selected?.id === work.id;
    return (
      <View
        key={work.id}
        style={{
          flexDirection: 'row',
          gap: 6,
          alignItems: 'flex-start',
          paddingHorizontal: 8,
          paddingVertical: 7,
          marginLeft: 2,
          borderRadius: 9,
          borderWidth: 1,
          borderColor: isSelected ? colors.ink : 'transparent',
          backgroundColor: isSelected ? colors.tintStrong : colors.white,
        }}
      >
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Approve ${work.title}`}
          aria-checked={approved}
          aria-disabled={busy || editionDirty}
          accessibilityState={{ checked: approved, disabled: busy || editionDirty }}
          disabled={busy || editionDirty}
          onPress={() => toggle(work)}
          style={{ padding: 3, marginTop: 1, opacity: busy || editionDirty ? 0.45 : 1 }}
        >
          <CheckboxGlyph state={approved} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Inspect ${work.title}`}
          disabled={busy}
          onPress={() => select(work)}
          style={{ flex: 1, minWidth: 0, gap: 2, paddingVertical: 1 }}
        >
          <Text style={{ color: colors.ink, fontSize: 13.5, lineHeight: 18, fontWeight: isSelected ? '700' : '600' }}>
            {work.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            {!!work.he_title && (
              <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'left', writingDirection: 'rtl' }}>
                {work.he_title}
              </Text>
            )}
            {work.excluded && (
              <Text style={{ color: colors.error, fontSize: 10.5, fontWeight: '700' }}>Excluded</Text>
            )}
          </View>
        </Pressable>
      </View>
    );
  }

  function categoryNode(category: LibraryCategory, depth = 0): React.ReactNode {
    const { total, checked: count } = filteredCategoryCounts(category, changes, status);
    if (!total && status !== 'ALL') return null;
    const checked: boolean | 'mixed' = total > 0 && count === total ? true : count > 0 ? 'mixed' : false;
    const open = !!expanded[category.key];
    const cacheKey = `${status}:${category.key}`;
    const page = branches[cacheKey];

    return (
      <View key={category.key} style={{ gap: 3 }}>
        <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center', paddingVertical: 4, paddingHorizontal: 1, borderRadius: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${open ? 'Collapse' : 'Expand'} ${category.path.join(' / ')}`}
            disabled={busy}
            onPress={() => { void expand(category); }}
            style={{ width: 18, height: 26, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{open ? '▾' : '▸'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Approve category ${category.path.join(' / ')}`}
            aria-checked={checked}
            aria-disabled={busy || editionDirty}
            accessibilityState={{ checked, disabled: busy || editionDirty }}
            disabled={busy || editionDirty}
            onPress={() => { void act(() => bulk(category, checked !== true)); }}
            style={{ padding: 2, opacity: busy || editionDirty ? 0.45 : 1 }}
          >
            <CheckboxGlyph state={checked} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Browse ${category.path.join(' / ')}`}
            disabled={busy}
            onPress={() => { void expand(category); }}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: 2, paddingLeft: 3, minWidth: 0 }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: colors.ink, fontSize: 13.5, fontWeight: '700', lineHeight: 18 }}>{category.title}</Text>
              {!!category.he_title && (
                <Text numberOfLines={1} style={{ color: colors.subtle, fontSize: 11.5, textAlign: 'left', writingDirection: 'rtl' }}>{category.he_title}</Text>
              )}
            </View>
            <View style={{ backgroundColor: count > 0 ? colors.tintStrong : colors.paper, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2, flexShrink: 0 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: count > 0 ? colors.ink : colors.muted }}>
                {count}/{total}
              </Text>
            </View>
          </Pressable>
        </View>
        {open && (
          <View style={{ borderLeftWidth: 1, borderColor: colors.line, marginLeft: depth < 5 ? 8 : 0, paddingLeft: depth < 5 ? 6 : 2, gap: 4 }}>
            {overview?.categories.filter(c => c.parent_key === category.key).map(c => categoryNode(c, depth + 1))}
            {pending[cacheKey] && <Text style={{ color: colors.muted, fontSize: 12, padding: 8 }}>Loading works…</Text>}
            {page?.works.map(workRow)}
            {page && page.works.length < page.total && (
              <CompactButton
                title={`Load more in ${category.title}`}
                variant="ghost"
                disabled={busy}
                onPress={() => {
                  void act(async () => {
                    const next = await treeWorks(category.key, page.works.length, status);
                    setBranches(p => ({ ...p, [cacheKey]: { ...next, works: [...page.works, ...next.works] } }));
                  });
                }}
              />
            )}
          </View>
        )}
      </View>
    );
  }

  if (!keepAdminScreen) return <Redirect href="/" />;
  const panelHeight = Math.max(520, height - 210);
  const fullCatalog = wide && catalogSize === 'full';
  const catalogWidth = catalogSize === 'wide' ? Math.min(600, Math.round(width * 0.48)) : width >= 1280 ? 420 : 370;

  return (
    <Screen maxWidth={1680}>
      {/* Compact Top Control Bar */}
      <Card style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <View style={{ backgroundColor: colors.ink, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 }}>
              <Text style={{ color: colors.white, fontSize: 12, fontWeight: '700' }}>
                {overview?.approved ?? 0} / {overview?.total ?? 0} Approved
              </Text>
            </View>
            {dirty > 0 && (
              <View style={{ backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentBorder, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700' }}>
                  {dirty} unsaved change{dirty === 1 ? '' : 's'}
                </Text>
              </View>
            )}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <CompactButton
              title={busy && dirty ? 'Saving…' : 'Save selections'}
              variant={dirty ? 'gold' : 'outline'}
              disabled={busy || !dirty || editionDirty || !overview}
              onPress={() => {
                void act(async () => {
                  await saveLibrary(overview!.revision, Object.values(changes).map(c => ({ id: c.id, approved: c.next })));
                  if (selected) setSelected({ ...selected, approved: changes[selected.id]?.next ?? selected.approved });
                  setChanges({});
                  await refresh();
                  setNotice('Work selections saved. Choose allowed editions in the inspector.');
                });
              }}
            />
            <CompactButton
              title="Reload"
              variant="outline"
              disabled={busy || editionDirty}
              onPress={() => { void act(async () => { await refresh(); setChanges({}); }); }}
            />
            <CompactButton
              title="Sync catalog"
              variant="tint"
              disabled={busy || !!dirty || editionDirty}
              onPress={() => {
                void act(async () => {
                  const result = await syncLibrary();
                  await refresh();
                  setNotice(`Synchronized ${result.work_count} works. ${result.new_count} new works remain unapproved.`);
                });
              }}
            />
          </View>
        </View>
      </Card>

      <EditionIndexPanel />

      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      {!wide && selected && (
        <CompactButton
          title={mobileDetail ? '← Back to library browser' : `Inspect ${selected.title} ›`}
          variant="tint"
          onPress={() => setMobileDetail(x => !x)}
          style={{ alignSelf: 'flex-start' }}
        />
      )}

      {/* Main 2-Pane Split */}
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: 16 }}>
        {/* Left Catalog Browser */}
        {(wide || !mobileDetail || !selected) && (
          <Card style={{ width: wide ? (fullCatalog ? '100%' : catalogWidth) : '100%', padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', letterSpacing: 0.9, color: colors.muted, textTransform: 'uppercase' }}>
                Sefaria Catalog
              </Text>
              {wide && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <CompactButton
                    title={catalogSize === 'wide' ? 'Normal' : 'Wider'}
                    accessibilityLabel={catalogSize === 'wide' ? 'Set catalog to normal width' : 'Widen catalog panel'}
                    variant={catalogSize === 'wide' ? 'tint' : 'ghost'}
                    onPress={() => setCatalogSize(s => (s === 'wide' ? 'normal' : 'wide'))}
                    style={{ minHeight: 28, paddingHorizontal: 8 }}
                  />
                  <CompactButton
                    title={fullCatalog ? 'Split view' : 'Expand ⤢'}
                    accessibilityLabel={fullCatalog ? 'Return to split view' : 'Expand catalog to full width'}
                    variant={fullCatalog ? 'primary' : 'outline'}
                    onPress={() => setCatalogSize(s => (s === 'full' ? 'normal' : 'full'))}
                    style={{ minHeight: 28, paddingHorizontal: 9 }}
                  />
                </View>
              )}
            </View>

            {/* Compact Search */}
            <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 9, backgroundColor: colors.paper, paddingHorizontal: 10, height: 38, gap: 6 }}>
              <Text style={{ color: colors.subtle, fontSize: 14 }}>⌕</Text>
              <TextInput
                accessibilityLabel="Search Hebrew or English title"
                value={query}
                editable={!busy}
                placeholder="Search Hebrew or English title…"
                placeholderTextColor={colors.subtle}
                onChangeText={value => { setQuery(value); setOffset(0); }}
                maxLength={200}
                style={{ flex: 1, fontSize: 13.5, color: colors.ink }}
              />
              {!!query && (
                <Pressable accessibilityRole="button" onPress={() => { setQuery(''); setOffset(0); }}>
                  <Text style={{ color: colors.muted, fontSize: 15, fontWeight: '700', paddingHorizontal: 4 }}>×</Text>
                </Pressable>
              )}
            </View>

            {/* Segmented Filter Bar */}
            <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 9, padding: 3, borderWidth: 1, borderColor: colors.line }}>
              {([
                { value: 'ALL', label: 'All' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'UNAPPROVED', label: 'Pending' },
                { value: 'REVIEW', label: 'Review' },
              ] as const).map(item => {
                const active = status === item.value;
                return (
                  <Pressable
                    key={item.value}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    disabled={busy}
                    onPress={() => { setStatus(item.value); setOffset(0); }}
                    style={{
                      flex: 1,
                      height: 30,
                      borderRadius: 7,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? colors.ink : 'transparent',
                    }}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '700', color: active ? colors.white : colors.muted }}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {searching && (
              <CompactButton
                title="← Back to category tree"
                variant="ghost"
                onPress={() => { setQuery(''); setStatus('ALL'); setOffset(0); }}
                style={{ alignSelf: 'flex-start' }}
              />
            )}

            <ScrollView
              nestedScrollEnabled
              style={{ maxHeight: wide ? panelHeight : 520 }}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 5, paddingRight: 2 }}
            >
              {!searching && overview && status === 'APPROVED' && !overview.approved && (
                <Paragraph>No approved books yet. Saving an allowed edition also approves its book.</Paragraph>
              )}
              {searching ? (
                <>
                  {loading && <Text style={{ color: colors.muted, fontSize: 12.5 }}>Searching…</Text>}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', paddingHorizontal: 4 }}>
                    {results?.total ?? 0} matching works
                  </Text>
                  {results?.works.map(workRow)}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, gap: 8 }}>
                    <CompactButton title="‹ Prev" disabled={loading || offset === 0} onPress={() => setOffset(x => Math.max(0, x - 40))} />
                    <Text style={{ fontSize: 11.5, color: colors.muted, fontWeight: '600' }}>
                      {results?.total ? `${offset + 1}–${Math.min(offset + 40, results.total)}` : '0'}
                    </Text>
                    <CompactButton title="Next ›" disabled={loading || offset + 40 >= (results?.total ?? 0)} onPress={() => setOffset(x => x + 40)} />
                  </View>
                </>
              ) : (
                overview?.categories.filter(c => !c.parent_key).map(c => categoryNode(c))
              )}
            </ScrollView>
          </Card>
        )}

        {/* Right Work Inspector */}
        {!fullCatalog && (wide || mobileDetail) && (
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', minWidth: 0 }}>
            <ScrollView
              nestedScrollEnabled
              style={wide ? { maxHeight: panelHeight + 220 } : undefined}
              contentContainerStyle={{ paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
            >
              {selected ? (
                <LibraryInspector
                  key={selected.id}
                  work={selected}
                  categories={overview?.categories ?? []}
                  policyRevision={overview?.revision ?? 0}
                  blocked={!!dirty || busy}
                  onSaved={async () => {
                    await refresh();
                    setNotice('Edition choices saved. Learners can use only the allowed editions.');
                  }}
                  onDirty={reportDirty}
                  onSetApproval={async (approved, revision) => {
                    setBusy(true);
                    try {
                      await saveLibrary(revision, [{ id: selected.id, approved }]);
                      await refresh();
                      setNotice(approved ? 'Book approved for its allowed editions.' : 'Book approval removed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  onReview={() =>
                    setChanges(previous => ({
                      ...previous,
                      [selected.id]: { id: selected.id, approved: false, category_keys: selected.category_keys, next: false },
                    }))
                  }
                />
              ) : (
                <Card style={{ padding: 28, gap: 14 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 1.4, color: colors.accent, textTransform: 'uppercase' }}>
                    Source Approval Workflow
                  </Text>
                  <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink }}>Select a work from the catalog</Text>
                  <Paragraph>
                    Browse categories on the left (e.g. Tanakh → Torah) or search by English or Hebrew title to inspect editions and preview full chapters.
                  </Paragraph>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
                    <StepChip num="1" text="Pick a work" />
                    <StepChip num="2" text="Allow Hebrew & English editions" />
                    <StepChip num="3" text="Save to publish to learners" />
                  </View>
                </Card>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </Screen>
  );
}

function StepChip({ num, text }: { num: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.white, fontSize: 11.5, fontWeight: '800' }}>{num}</Text>
      </View>
      <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}
