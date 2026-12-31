import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BulkEditionPreview, EditionChoice, LibraryCategory, LibraryWork } from '../domain/library';
import { applyEdition, bulkEditionTargets, requestEditionIndex } from '../services/library';
import { messageOf } from '../services/auth/controller';
import { Button, colors, CompactButton, Field, Notice, Paragraph } from './ui';
import { Choice } from './learning-ui';

export function BulkEditionReview({
  work,
  editions,
  categories,
  blocked,
  onSaved,
}: {
  work: LibraryWork;
  editions: EditionChoice[];
  categories: LibraryCategory[];
  blocked: boolean;
  onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<'EDITION' | 'CATEGORY' | 'REVIEW'>('EDITION');
  const [edition, setEdition] = useState<EditionChoice | null>(null);
  const [category, setCategory] = useState<LibraryCategory | null>(null);
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<BulkEditionPreview | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [makeDefault, setMakeDefault] = useState(false);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [working, setWorking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const generation = useRef(0);

  useEffect(() => () => { generation.current++; }, []);
  const available = editions.filter(e => e.allowed);

  function close() {
    if (saving) return;
    generation.current++;
    setOpen(false);
    setWorking(false);
  }

  async function prepare(scope: LibraryCategory) {
    if (!edition) return;
    const run = ++generation.current;
    setCategory(scope);
    setStage('REVIEW');
    setPreview(null);
    setSelected([]);
    setMakeDefault(false);
    setQuery('');
    setError(null);
    setWorking(true);
    setProgress('Finding matching books…');
    try {
      const initial = await bulkEditionTargets(edition.version_key, scope.key);
      if (run !== generation.current) return;
      setPreview(initial);
      if (initial.index && initial.index.fresh < initial.index.total) {
        void requestEditionIndex(scope.key, edition.version_key)
          .then(index => { if (run === generation.current) setPreview(p => (p ? { ...p, index } : p)); })
          .catch(() => { if (run === generation.current) setError('Background refresh could not start. Stored matches are still available.'); });
      }
    } catch (e) {
      if (run === generation.current) setError(messageOf(e));
    } finally {
      if (run === generation.current) setWorking(false);
    }
  }

  useEffect(() => {
    if (!open || stage !== 'REVIEW' || !category || !edition || saving || selected.length || !preview?.index || !(preview.index.queued + preview.index.running)) return;
    let active = true;
    const run = generation.current;
    const timer = setInterval(() => {
      void bulkEditionTargets(edition.version_key, category.key)
        .then(next => { if (active && run === generation.current) setPreview(next); })
        .catch(() => {});
    }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [open, stage, category, edition, saving, selected.length, preview?.index]);

  const matches = preview?.works.filter(w => !!w.version_key && !w.blocked && !w.needs_check) ?? [];
  const visible = (showUnavailable ? preview?.works ?? [] : matches).filter(w =>
    `${w.title} ${w.he_title}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const scopes = categories
    .filter(c => (query.trim() ? c.path.join(' / ').toLocaleLowerCase().includes(query.toLocaleLowerCase()) : work.category_keys.includes(c.key)))
    .slice(0, 40);

  async function save() {
    if (!edition || !category || !preview || !selected.length) return;
    setSaving(true);
    setError(null);
    try {
      const result = await applyEdition(edition.version_key, category.key, preview.revision, selected, makeDefault);
      setNotice(`Applied ${edition.versionTitle} to ${result.applied} ${result.applied === 1 ? 'book' : 'books'}${makeDefault ? ' as the default' : ''}.`);
      setOpen(false);
      setPreview(null);
      await onSaved();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <CompactButton
          title="Apply edition to other books…"
          variant="outline"
          disabled={blocked || !work.approved || !available.length}
          onPress={() => {
            setStage('EDITION');
            setEdition(null);
            setCategory(null);
            setQuery('');
            setPreview(null);
            setError(null);
            setNotice(null);
            setOpen(true);
          }}
        />
        {notice && <Text style={{ fontSize: 12.5, color: '#1E5B36', fontWeight: '600' }}>{notice}</Text>}
      </View>

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
          <View style={{ flex: 1, width: '100%', maxWidth: 920, alignSelf: 'center' }}>
            {/* Clean Modal Header */}
            <View style={{ padding: 18, backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <View>
                  <Text style={{ fontSize: 19, fontWeight: '800', color: colors.ink }}>Apply edition across books</Text>
                  <Text style={{ fontSize: 12.5, color: colors.muted }}>Exact edition matching only · approvals are reviewed before saving</Text>
                </View>
                <CompactButton title={working ? 'Cancel' : 'Close'} disabled={saving} onPress={close} />
              </View>

              {/* Step Pills */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {(['EDITION', 'CATEGORY', 'REVIEW'] as const).map((step, i) => {
                  const active = stage === step;
                  const done = (step === 'EDITION' && stage !== 'EDITION') || (step === 'CATEGORY' && stage === 'REVIEW');
                  const label = step === 'EDITION' ? '1. Edition' : step === 'CATEGORY' ? '2. Category' : '3. Review & apply';
                  return (
                    <View
                      key={step}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: active ? colors.ink : done ? colors.tintStrong : colors.paper,
                        borderWidth: 1,
                        borderColor: active ? colors.ink : colors.line,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.white : done ? colors.ink : colors.muted }}>
                        {done ? '✓ ' : ''}{label}{i < 2 ? '' : ''}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 32 }}>
              {error && <Notice error>{error}</Notice>}

              {stage === 'EDITION' && (
                <View style={{ gap: 10 }}>
                  <Paragraph>Choose an edition already saved as allowed for {work.title}.</Paragraph>
                  {available.map(e => (
                    <Pressable
                      key={e.version_key}
                      accessibilityRole="button"
                      onPress={() => { setEdition(e); setStage('CATEGORY'); setQuery(''); }}
                      style={({ pressed }) => ({
                        backgroundColor: pressed ? colors.tint : colors.white,
                        borderWidth: 1,
                        borderColor: colors.line,
                        borderRadius: 12,
                        padding: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      })}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.ink }}>{e.versionTitle}</Text>
                        <Text style={{ fontSize: 12, color: colors.muted }}>{e.languageFamilyName} · {e.license}</Text>
                      </View>
                      <Text style={{ fontSize: 16, color: colors.accent, fontWeight: '700' }}>›</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {edition && stage !== 'EDITION' && (
                <View style={{ backgroundColor: colors.tint, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.tintStrong }}>
                  <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 13.5 }}>
                    {edition.languageFamilyName} · {edition.versionTitle}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>Exact edition and language matches only.</Text>
                </View>
              )}

              {stage === 'CATEGORY' && (
                <View style={{ gap: 10 }}>
                  <Paragraph>Choose a category scope (includes subcategories).</Paragraph>
                  <Field label="Find a category" value={query} onChangeText={setQuery} />
                  {scopes.map(c => (
                    <Pressable
                      key={c.key}
                      accessibilityRole="button"
                      onPress={() => { void prepare(c); }}
                      style={({ pressed }) => ({
                        backgroundColor: pressed ? colors.tint : colors.white,
                        borderWidth: 1,
                        borderColor: colors.line,
                        borderRadius: 11,
                        padding: 13,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      })}
                    >
                      <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink }}>
                        {c.path.join(' / ')}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.muted, fontWeight: '600' }}>{c.total} books ›</Text>
                    </Pressable>
                  ))}
                  {!scopes.length && <Paragraph>No matching categories.</Paragraph>}
                  <View style={{ flexDirection: 'row', paddingTop: 4 }}>
                    <CompactButton title="← Choose another edition" onPress={() => setStage('EDITION')} />
                  </View>
                </View>
              )}

              {stage === 'REVIEW' && (
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 14 }}>
                      Scope: {category?.path.join(' / ')}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <CompactButton title="Change category" disabled={saving} onPress={() => { setStage('CATEGORY'); setQuery(''); setPreview(null); }} />
                      {category && <CompactButton title="Reload matches" disabled={saving} onPress={() => { void prepare(category); }} />}
                    </View>
                  </View>

                  {working ? (
                    <Notice>{progress} · No approvals are being changed.</Notice>
                  ) : preview && (
                    <>
                      {preview.index && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, backgroundColor: colors.white, padding: 11, borderRadius: 10, borderWidth: 1, borderColor: colors.line }}>
                          <Text style={{ fontSize: 12.5, color: colors.muted, flex: 1 }}>
                            Index: {preview.index.indexed}/{preview.index.total} indexed · {preview.index.queued + preview.index.running} refreshing
                          </Text>
                          <CompactButton
                            title="Refresh scope"
                            variant="ghost"
                            disabled={saving}
                            onPress={() => {
                              if (!category || !edition) return;
                              void requestEditionIndex(category.key, edition.version_key, true)
                                .then(index => setPreview(p => (p ? { ...p, index } : p)))
                                .catch(e => setError(messageOf(e)));
                            }}
                          />
                        </View>
                      )}

                      <Paragraph>
                        {matches.length} exact matches · {preview.works.length - matches.length} unavailable/blocked · {selected.length} selected. Applying approves checked books.
                      </Paragraph>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        <Choice label="Make default edition" selected={makeDefault} disabled={saving} onPress={() => setMakeDefault(v => !v)} />
                        <Choice label="Show unavailable" selected={showUnavailable} disabled={saving} onPress={() => setShowUnavailable(v => !v)} />
                        <CompactButton title="Select all matches" variant="tint" disabled={saving || !matches.length} onPress={() => setSelected(matches.map(w => w.id))} />
                        <CompactButton title="Clear" variant="ghost" disabled={saving || !selected.length} onPress={() => setSelected([])} />
                      </View>

                      {makeDefault && (
                        <Notice>Replaces the default for this language in checked books. Other allowed editions stay allowed.</Notice>
                      )}

                      <Field label="Filter books in review" value={query} editable={!saving} onChangeText={setQuery} />

                      <View style={{ backgroundColor: colors.white, borderRadius: 12, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
                        {visible.map((w, i) => {
                          const eligible = !!w.version_key && !w.blocked && !w.needs_check;
                          return (
                            <View
                              key={w.id}
                              style={{
                                padding: 12,
                                borderTopWidth: i ? 1 : 0,
                                borderColor: colors.line,
                                gap: 4,
                              }}
                            >
                              <Choice
                                label={w.title}
                                selected={selected.includes(w.id)}
                                disabled={saving || !eligible}
                                onPress={() => setSelected(ids => (ids.includes(w.id) ? ids.filter(id => id !== w.id) : [...ids, w.id]))}
                              />
                              <Text style={{ color: colors.muted, fontSize: 12, paddingLeft: 4 }}>
                                {w.he_title ? `${w.he_title} · ` : ''}
                                {w.blocked ? 'Blocked by policy' : w.needs_check ? 'Editions not checked' : !w.version_key ? 'Exact edition not available' : w.allowed ? (w.preferred ? 'Already default' : 'Already allowed') : 'Will be allowed'}
                                {!w.approved && eligible ? ' · Will also approve book' : ''}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </>
                  )}
                </View>
              )}
            </ScrollView>

            {stage === 'REVIEW' && preview && !working && (
              <View style={{ padding: 16, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.line }}>
                <Button
                  title={saving ? 'Applying…' : `Apply to ${selected.length} selected ${selected.length === 1 ? 'book' : 'books'}`}
                  disabled={saving || blocked || !selected.length}
                  onPress={() => { void save(); }}
                />
              </View>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}
