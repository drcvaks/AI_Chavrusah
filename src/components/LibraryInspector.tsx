import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { inspectLibraryWork, saveEditionChoices } from '../services/library';
import type { EditionChoice, LibraryCategory, LibraryWork, WorkInspection } from '../domain/library';
import { plainText } from '../../supabase/functions/_shared/library/catalog';
import { messageOf } from '../services/auth/controller';
import { Card, colors, CompactButton, Field, Notice, Paragraph } from './ui';
import { CheckOption, Choice, SectionTitle } from './learning-ui';
import { AdminSectionReader } from './AdminSectionReader';
import { EditionShortlist } from './EditionShortlist';
import { EditionUsageHint } from './EditionUsageHint';
import { orderReviewEditions } from '../domain/edition-hints';
import { BulkEditionReview } from './BulkEditionReview';

export function LibraryInspector({
  work,
  categories,
  policyRevision,
  blocked,
  onSaved,
  onDirty,
  onReview,
  onSetApproval,
}: {
  work: LibraryWork;
  categories: LibraryCategory[];
  policyRevision: number;
  blocked: boolean;
  onSaved: () => Promise<void>;
  onDirty: (dirty: boolean) => void;
  onReview: () => void;
  onSetApproval: (approved: boolean, revision: number) => Promise<void>;
}) {
  const [inspection, setInspection] = useState<WorkInspection | null>(null);
  const [choices, setChoices] = useState<EditionChoice[]>([]);
  const [tab, setTab] = useState<'EDITIONS' | 'CONTENTS' | 'ABOUT'>('EDITIONS');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [language, setLanguage] = useState('hebrew');
  const [search, setSearch] = useState('');
  const [editionInfo, setEditionInfo] = useState<Record<string, boolean>>({});
  const [hebrewKey, setHebrewKey] = useState<string | null>(null);
  const [englishKey, setEnglishKey] = useState<string | null>(null);
  const [shortlistKeys, setShortlistKeys] = useState<string[]>([]);

  const dirty =
    !!inspection &&
    JSON.stringify(choices.map(e => [e.version_key, e.allowed, e.preferred])) !==
      JSON.stringify(inspection.editions.map(e => [e.version_key, e.allowed, e.preferred]));

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);

  useEffect(() => {
    let active = true;
    void inspectLibraryWork(work.id)
      .then(data => {
        if (active) {
          setInspection(data);
          setChoices(data.editions);
          setLanguage(data.editions.some(e => e.languageFamilyName === 'hebrew') ? 'hebrew' : 'english');
          setHebrewKey(
            data.editions.find(e => e.preferred && e.languageFamilyName === 'hebrew')?.version_key ??
              data.editions.find(e => e.languageFamilyName === 'hebrew')?.version_key ??
              null,
          );
          setEnglishKey(data.editions.find(e => e.preferred && e.languageFamilyName === 'english')?.version_key ?? null);
        }
      })
      .catch(e => { if (active) setError(messageOf(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [work.id]);

  // Refresh a changed saved revision without remounting the reader or losing its
  // current chapter/edition choices. A dirty draft retains its conflict check.
  useEffect(() => {
    if (!inspection || policyRevision <= inspection.revision || dirty || busy) return;
    let active = true;
    void inspectLibraryWork(work.id)
      .then(data => { if (active) { setInspection(data); setChoices(data.editions); } })
      .catch(e => { if (active) setError(messageOf(e)); });
    return () => { active = false; };
  }, [work.id, policyRevision, inspection, dirty, busy]);

  async function act(fn: () => Promise<void>) {
    setBusy(true); setError(null); setNotice(null);
    try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  }

  function edit(key: string, allowed: boolean, preferred = false) {
    const edition = choices.find(e => e.version_key === key);
    setChoices(current =>
      current.map(e =>
        e.version_key === key
          ? { ...e, allowed, preferred: preferred && allowed }
          : preferred && e.languageFamilyName === edition?.languageFamilyName
            ? { ...e, preferred: false }
            : e,
      ),
    );
    if (preferred && allowed) {
      if (edition?.languageFamilyName === 'hebrew') setHebrewKey(key);
      if (edition?.languageFamilyName === 'english') setEnglishKey(key);
    }
  }

  function selectEdition(family: 'hebrew' | 'english', key: string | null) {
    if (family === 'hebrew') setHebrewKey(key);
    else setEnglishKey(key);
  }

  function save() {
    if (!inspection) return;
    void act(async () => {
      await saveEditionChoices(work.id, inspection.revision, choices);
      const current = await inspectLibraryWork(work.id);
      setInspection(current);
      setChoices(current.editions);
      await onSaved();
      setNotice(
        choices.some(e => e.allowed)
          ? 'Book and allowed editions saved.'
          : 'Edition choices saved. No editions are enabled for learning.',
      );
    });
  }

  function discard() {
    if (inspection) setChoices(inspection.editions);
    setError(null);
    setNotice(null);
  }

  const allowedCount = choices.filter(e => e.allowed).length;
  const languages = [...new Set(choices.map(e => e.languageFamilyName))].sort(
    (a, b) => (a === 'hebrew' ? -1 : a === 'english' ? 0 : 1) - (b === 'hebrew' ? -1 : b === 'english' ? 0 : 1) || a.localeCompare(b),
  );
  const filtered = orderReviewEditions(
    choices.filter(
      e =>
        (language === 'ALL' || e.languageFamilyName === language) &&
        `${e.versionTitle} ${e.hebrewTitle}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
    ),
    shortlistKeys,
  );

  return (
    <View style={{ gap: 14 }}>
      {/* Clean Work Header Card */}
      <Card style={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 200, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink }}>{work.title}</Text>
              {!!work.he_title && (
                <Text style={{ fontSize: 18, color: colors.muted, writingDirection: 'rtl' }}>{work.he_title}</Text>
              )}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <StatusPill
                label={work.approved ? 'Approved' : 'Not approved'}
                tone={work.approved ? 'green' : 'neutral'}
              />
              {work.excluded && <StatusPill label="Globally excluded" tone="red" />}
              {inspection && (
                <StatusPill label={`${allowedCount} edition${allowedCount === 1 ? '' : 's'} allowed`} tone={allowedCount ? 'blue' : 'amber'} />
              )}
            </View>
            {!!plainText(String(work.metadata.enShortDesc ?? '')) && (
              <Text numberOfLines={2} style={{ fontSize: 13.5, color: colors.muted, lineHeight: 20 }}>
                {plainText(String(work.metadata.enShortDesc ?? ''))}
              </Text>
            )}
          </View>

          {inspection && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <CompactButton
                title={work.approved ? 'Remove approval' : 'Approve book'}
                variant={work.approved ? 'danger' : 'gold'}
                disabled={blocked || busy || dirty || (!work.approved && work.excluded)}
                onPress={() => {
                  void act(async () => {
                    await onSetApproval(!work.approved, Math.max(policyRevision, inspection.revision));
                    const current = await inspectLibraryWork(work.id);
                    setInspection(current);
                    setChoices(current.editions);
                  });
                }}
              />
            </View>
          )}
        </View>

        {/* Segmented Inspector Tabs */}
        <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: colors.line, alignSelf: 'flex-start', flexWrap: 'wrap' }}>
          {([
            { key: 'EDITIONS', label: `Editions${inspection ? ` (${choices.length})` : ''}` },
            { key: 'CONTENTS', label: 'Section Reader' },
            { key: 'ABOUT', label: 'Overview' },
          ] as const).map(item => {
            const active = tab === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(item.key)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 7,
                  backgroundColor: active ? colors.white : 'transparent',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: active ? '700' : '600', color: active ? colors.ink : colors.muted }}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {loading && <Paragraph>Loading contents and edition metadata…</Paragraph>}
      {error && (tab !== 'CONTENTS' || !inspection) && <Notice error>{error}</Notice>}
      {notice && tab !== 'CONTENTS' && <Notice>{notice}</Notice>}

      {/* Compact Utility Row (Shortlist + Bulk Edition Apply) */}
      {inspection && tab !== 'ABOUT' && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-start' }}>
            <BulkEditionReview
              work={work}
              editions={inspection.editions}
              categories={categories}
              blocked={blocked || busy || dirty}
              onSaved={async () => {
                await onSaved();
                const current = await inspectLibraryWork(work.id);
                setInspection(current);
                setChoices(current.editions);
              }}
            />
          </View>
          <EditionShortlist
            workId={work.id}
            editions={choices}
            onLoaded={setShortlistKeys}
            onReview={(family, key) => { selectEdition(family, key); setTab('CONTENTS'); }}
          />
        </View>
      )}

      {/* EDITIONS TAB (Primary fast approval workflow) */}
      {inspection && tab === 'EDITIONS' && (
        <Card style={{ padding: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View>
              <SectionTitle>Allowed editions</SectionTitle>
              <Text style={{ fontSize: 12.5, color: colors.muted }}>
                Check editions to allow for learners. Saving any allowed edition also approves this book.
              </Text>
            </View>
          </View>

          {blocked && <Notice>Save or discard the work selections on the left before editing editions.</Notice>}

          {/* Sticky-feeling Dirty Save Bar */}
          {dirty && (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: 12,
                borderRadius: 10,
                backgroundColor: colors.accentSoft,
                borderWidth: 1,
                borderColor: colors.accentBorder,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>
                Unsaved changes · {allowedCount} allowed
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <CompactButton title="Discard" disabled={busy} onPress={discard} />
                <CompactButton title={busy ? 'Saving…' : 'Save edition choices'} variant="primary" disabled={busy || blocked} onPress={save} />
              </View>
            </View>
          )}

          {/* Language Pills + Search */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {[...languages, 'ALL'].map(value => (
              <Choice
                key={value}
                label={value === 'ALL' ? 'All languages' : value.charAt(0).toUpperCase() + value.slice(1)}
                selected={language === value}
                onPress={() => setLanguage(value)}
              />
            ))}
          </View>

          <Field label="Find an edition" value={search} onChangeText={setSearch} placeholder="Filter edition title…" />

          <ScrollView nestedScrollEnabled style={{ maxHeight: 500 }}>
            <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: 'hidden' }}>
              {filtered.map((e, idx) => (
                <View
                  key={e.version_key}
                  style={{
                    padding: 14,
                    borderTopWidth: idx ? 1 : 0,
                    borderColor: colors.line,
                    backgroundColor: e.preferred ? '#F8FAFC' : colors.white,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <View style={{ flex: 1, minWidth: 220, gap: 4 }}>
                      <CheckOption
                        label={e.versionTitle}
                        checked={e.allowed}
                        disabled={busy || blocked}
                        onChange={() => edit(e.version_key, !e.allowed, e.preferred)}
                      />
                      {!!e.hebrewTitle && (
                        <Text style={{ color: colors.muted, fontSize: 13, writingDirection: 'rtl', alignSelf: 'flex-start' }}>
                          {e.hebrewTitle}
                        </Text>
                      )}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <EditionUsageHint edition={e} />
                        <Text style={{ color: colors.subtle, fontSize: 12 }}>
                          {e.languageFamilyName} · {e.license}
                        </Text>
                        {e.preferred && <StatusPill label="Default" tone="blue" />}
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      <CompactButton
                        title={e.preferred ? '★ Default' : 'Set default'}
                        variant={e.preferred ? 'tint' : 'outline'}
                        disabled={busy || blocked || e.preferred}
                        onPress={() => edit(e.version_key, true, true)}
                      />
                      {(e.languageFamilyName === 'hebrew' || e.languageFamilyName === 'english') && (
                        <CompactButton
                          title="Read"
                          variant="outline"
                          onPress={() => { selectEdition(e.languageFamilyName as 'hebrew' | 'english', e.version_key); setTab('CONTENTS'); }}
                        />
                      )}
                      <CompactButton
                        title={editionInfo[e.version_key] ? 'Hide info' : 'Info'}
                        variant="ghost"
                        onPress={() => setEditionInfo(current => ({ ...current, [e.version_key]: !current[e.version_key] }))}
                      />
                    </View>
                  </View>

                  {editionInfo[e.version_key] && (
                    <View style={{ backgroundColor: colors.paper, borderRadius: 8, padding: 10, gap: 4 }}>
                      <Text style={{ fontSize: 13, color: colors.ink, lineHeight: 19 }}>
                        {plainText(e.notes ?? '') || 'No edition notes supplied by Sefaria.'}
                      </Text>
                      <Text selectable style={{ color: colors.subtle, fontSize: 11.5 }}>{e.versionSource}</Text>
                    </View>
                  )}
                </View>
              ))}
              {!filtered.length && (
                <View style={{ padding: 18 }}>
                  <Paragraph>No editions match your filter.</Paragraph>
                </View>
              )}
            </View>
          </ScrollView>
        </Card>
      )}

      {/* SECTION READER TAB (kept mounted so chapter & scroll state survive tab switches) */}
      {inspection && (
        <View style={{ display: tab === 'CONTENTS' ? 'flex' : 'none' }}>
          <AdminSectionReader
            workId={work.id}
            title={work.title}
            contents={inspection.contents}
            editions={choices}
            shortlistKeys={shortlistKeys}
            active={tab === 'CONTENTS'}
            hebrewKey={hebrewKey}
            englishKey={englishKey}
            onSelect={selectEdition}
            onAllow={(key, allowed) => edit(key, allowed, choices.find(e => e.version_key === key)?.preferred)}
            onDefault={key => edit(key, true, true)}
            onSave={save}
            onDiscard={discard}
            dirty={dirty}
            blocked={blocked}
            saving={busy}
            saveError={error}
            saveMessage={notice}
          />
        </View>
      )}

      {/* OVERVIEW TAB */}
      {inspection && tab === 'ABOUT' && (
        <Card style={{ padding: 18, gap: 14 }}>
          <SectionTitle>Inside this work</SectionTitle>
          <Paragraph>{plainText(String(inspection.metadata.enDesc ?? inspection.metadata.enShortDesc ?? 'No description supplied.'))}</Paragraph>
          <View style={{ backgroundColor: colors.paper, borderRadius: 11, padding: 14, gap: 6, borderWidth: 1, borderColor: colors.line }}>
            <Text style={{ fontSize: 13, color: colors.ink }}>
              <Text style={{ fontWeight: '700' }}>Authors: </Text>
              {Array.isArray(inspection.metadata.authors)
                ? inspection.metadata.authors.map(a => (typeof a === 'object' && a ? [a.en, a.he].filter(Boolean).join(' · ') : String(a))).join(', ') || 'Not supplied'
                : 'Not supplied'}
            </Text>
            <Text style={{ fontSize: 13, color: colors.ink }}>
              <Text style={{ fontWeight: '700' }}>Structure: </Text>
              {inspection.contents.length} top-level chapters / sections · {choices.length} editions · {allowedCount} allowed
            </Text>
            <Text style={{ fontSize: 13, color: colors.ink }}>
              <Text style={{ fontWeight: '700' }}>Default Hebrew: </Text>
              {choices.find(e => e.preferred && e.languageFamilyName === 'hebrew')?.versionTitle ?? 'Not selected'}
            </Text>
            <Text style={{ fontSize: 13, color: colors.ink }}>
              <Text style={{ fontWeight: '700' }}>Default English: </Text>
              {choices.find(e => e.preferred && e.languageFamilyName === 'english')?.versionTitle ?? 'Not selected'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <CompactButton title="Choose editions" variant="primary" onPress={() => setTab('EDITIONS')} />
            <CompactButton title="Open Section Reader" variant="outline" onPress={() => setTab('CONTENTS')} />
            {!work.approved && !work.current_approval_id && (
              <CompactButton title="Mark reviewed (no approval)" variant="ghost" disabled={blocked || busy || dirty} onPress={onReview} />
            )}
          </View>
        </Card>
      )}
    </View>
  );
}

function StatusPill({ label, tone }: { label: string; tone: 'green' | 'red' | 'blue' | 'amber' | 'neutral' }) {
  const palette = {
    green: { bg: '#EBF5EE', border: '#C8E2CF', text: '#1E5B36' },
    red: { bg: '#FEF2F2', border: '#F2C6C6', text: '#A83232' },
    blue: { bg: colors.tint, border: colors.tintStrong, text: colors.ink },
    amber: { bg: colors.accentSoft, border: colors.accentBorder, text: colors.accent },
    neutral: { bg: colors.paper, border: colors.lineStrong, text: colors.muted },
  }[tone];
  return (
    <View style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
      <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}
