import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { inspectLibraryWork, previewEdition, saveEditionChoices } from '../services/library';
import type { AdminPreview, ContentSection, EditionChoice, LibraryWork, WorkInspection } from '../domain/library';
import { plainText } from '../../supabase/functions/_shared/library/catalog';
import { messageOf } from '../services/auth/controller';
import { Button, Card, colors, Field, Notice, Paragraph } from './ui';
import { Choice, SectionTitle } from './learning-ui';

export function LibraryInspector({ work, blocked, onSaved, onDirty, onReview }: { work: LibraryWork; blocked: boolean; onSaved: () => Promise<void>; onDirty: (dirty: boolean) => void; onReview: () => void }) {
  const [inspection, setInspection] = useState<WorkInspection | null>(null);
  const [choices, setChoices] = useState<EditionChoice[]>([]);
  const [tab, setTab] = useState<'ABOUT' | 'CONTENTS' | 'EDITIONS'>('ABOUT');
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  const [language, setLanguage] = useState('hebrew'); const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({}); const [ref, setRef] = useState(''); const [sampleEdition, setSampleEdition] = useState<string | null>(null); const [sample, setSample] = useState<AdminPreview | null>(null);
  const [editionInfo, setEditionInfo] = useState<Record<string, boolean>>({});
  const [reload, setReload] = useState(0);
  const dirty = !!inspection && JSON.stringify(choices.map(e => [e.version_key, e.allowed, e.preferred])) !== JSON.stringify(inspection.editions.map(e => [e.version_key, e.allowed, e.preferred]));
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => {
    let active = true;
    void inspectLibraryWork(work.id).then(data => { if (active) { setInspection(data); setChoices(data.editions); setSample(null); setLanguage(data.editions.some(e => e.languageFamilyName === 'hebrew') ? 'hebrew' : data.editions.some(e => e.languageFamilyName === 'english') ? 'english' : 'ALL'); setRef(data.contents[0]?.sample ?? ''); setSampleEdition(data.editions.find(e => e.preferred && e.languageFamilyName === 'hebrew')?.version_key ?? data.editions.find(e => e.preferred)?.version_key ?? null); } })
      .catch(e => { if (active) setError(messageOf(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [work.id, reload]);
  async function act(fn: () => Promise<void>) { setBusy(true); setError(null); setNotice(null); try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } }
  function edit(key: string, allowed: boolean, preferred = false) {
    setChoices(current => current.map(e => e.version_key === key ? { ...e, allowed, preferred: preferred && allowed } : preferred && e.languageFamilyName === current.find(x => x.version_key === key)?.languageFamilyName ? { ...e, preferred: false } : e));
  }
  function section(node: ContentSection, depth = 0): React.ReactNode {
    return <View key={node.reference} style={{ marginLeft: Math.min(depth * 14, 56), gap: 8, paddingVertical: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open contents ${node.reference}`} onPress={() => { setRef(node.sample); setSample(null); if (node.children.length) setExpanded(x => ({ ...x, [node.reference]: !x[node.reference] })); }} style={{ padding: 12, backgroundColor: ref === node.sample ? colors.paper : colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8 }}>
        <Text style={{ color: colors.ink }}>{node.children.length ? expanded[node.reference] ? '▾ ' : '▸ ' : ''}{node.label} · {node.segments} {node.children.length ? 'sections' : 'segments'}</Text>
      </Pressable>
      {expanded[node.reference] && node.children.map(child => section(child, depth + 1))}
    </View>;
  }
  const languages = [...new Set(choices.map(e => e.languageFamilyName))].sort((a, b) => (a === 'hebrew' ? -1 : a === 'english' ? 0 : 1) - (b === 'hebrew' ? -1 : b === 'english' ? 0 : 1) || a.localeCompare(b));
  const filtered = choices.filter(e => (language === 'ALL' || e.languageFamilyName === language) && `${e.versionTitle} ${e.hebrewTitle}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  return <View style={{ gap: 16 }}>
    <Card><SectionTitle>{work.title}</SectionTitle><Paragraph>{work.he_title}{'\n'}{work.approved ? 'Work approved' : 'Work not approved'}{work.excluded ? ' · Globally excluded' : ''}</Paragraph>
      <Paragraph>{plainText(String(work.metadata.enShortDesc ?? ''))}</Paragraph>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['ABOUT', 'CONTENTS', 'EDITIONS'] as const).map(value => <Choice key={value} label={value === 'ABOUT' ? 'Overview' : value === 'CONTENTS' ? 'Chapters & sections' : 'Hebrew & translations'} selected={tab === value} onPress={() => setTab(value)} />)}</View>
    </Card>
    {loading && <Paragraph>Loading contents and edition metadata…</Paragraph>}{error && <Notice error>{error}</Notice>}{notice && <Notice>{notice}</Notice>}
    {inspection && tab === 'ABOUT' && <Card><SectionTitle>Inside this work</SectionTitle><Paragraph>{plainText(String(inspection.metadata.enDesc ?? inspection.metadata.enShortDesc ?? 'No description supplied.'))}</Paragraph>
      <Paragraph>Authors: {Array.isArray(inspection.metadata.authors) ? inspection.metadata.authors.map(a => typeof a === 'object' && a ? [a.en, a.he].filter(Boolean).join(' · ') : String(a)).join(', ') || 'Not supplied' : 'Not supplied'}{'\n'}{inspection.contents.length} top-level chapters / sections · {choices.length} available editions · {choices.filter(e => e.allowed).length} allowed</Paragraph>
      <Paragraph>Default Hebrew: {choices.find(e => e.preferred && e.languageFamilyName === 'hebrew')?.versionTitle ?? 'Not selected'}{'\n'}Default English: {choices.find(e => e.preferred && e.languageFamilyName === 'english')?.versionTitle ?? 'Not selected'}</Paragraph>
      <Button title="Browse chapters and samples" onPress={() => setTab('CONTENTS')} /><Button title="Choose Hebrew text and translations" secondary onPress={() => setTab('EDITIONS')} />
      {!work.approved && !work.current_approval_id && <Button title="Mark reviewed without approving work" secondary disabled={blocked || busy || dirty} onPress={onReview} />}
    </Card>}
    {inspection && tab === 'CONTENTS' && <Card><SectionTitle>Chapters & sections</SectionTitle><Paragraph>Select a chapter or section to set the sample reference. Expand sections for more detail. Counts describe Sefaria’s work structure; individual editions may have gaps.</Paragraph>
      <ScrollView nestedScrollEnabled style={{ maxHeight: 300 }}>{inspection.contents.map(node => section(node))}</ScrollView>{!inspection.contents.length && <Paragraph>Contents unavailable. Enter a known exact reference below.</Paragraph>}
    </Card>}
    {inspection && tab === 'EDITIONS' && <Card><SectionTitle>Allowed editions</SectionTitle><Paragraph>Choose the Hebrew texts and translations this app may use. Set one default per language. Unselected and newly added editions stay unavailable to learners.</Paragraph>
      {blocked && <Notice>Save or discard the work selections on the left before editing editions.</Notice>}
      <Paragraph>{dirty ? 'Unsaved edition choices' : 'Edition choices saved'} · {choices.filter(e => e.allowed).length} allowed</Paragraph>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[...languages, 'ALL'].map(value => <Choice key={value} label={value === 'ALL' ? 'All languages' : value.charAt(0).toUpperCase() + value.slice(1)} selected={language === value} onPress={() => setLanguage(value)} />)}</View>
      <Field label="Find an edition" value={search} onChangeText={setSearch} />
      <Button title="Save edition choices" disabled={!dirty || busy || blocked} onPress={() => { void act(async () => { await saveEditionChoices(work.id, inspection.revision, choices); setInspection({ ...inspection, editions: choices }); await onSaved(); setReload(x => x + 1); setNotice('Edition choices saved. Only allowed editions are available to learners.'); }); }} />
      <Button title="Discard edition changes" secondary disabled={busy || !dirty} onPress={() => { setChoices(inspection.editions); setError(null); }} />
      <ScrollView nestedScrollEnabled style={{ maxHeight: 450 }}>{filtered.map(e => <View key={e.version_key} style={{ paddingVertical: 16, borderTopWidth: 1, borderColor: colors.line, gap: 10 }}>
        <Choice label={`Allow ${e.versionTitle}`} selected={e.allowed} disabled={busy || blocked} onPress={() => edit(e.version_key, !e.allowed, e.preferred)} />
        {e.hebrewTitle ? <Paragraph>{e.hebrewTitle}</Paragraph> : null}<Paragraph>{e.languageFamilyName} · {e.license}{'\n'}{e.preferred ? 'Default for this language' : e.allowed ? 'Allowed alternative' : 'Not allowed for learning'}</Paragraph>
        <Button title={e.preferred ? `Default ${e.languageFamilyName} edition` : `Use as default ${e.languageFamilyName}`} secondary disabled={busy || blocked || e.preferred} onPress={() => edit(e.version_key, true, true)} />
        <Button title={`About edition ${e.versionTitle}`} secondary onPress={() => setEditionInfo(current => ({ ...current, [e.version_key]: !current[e.version_key] }))} />
        {editionInfo[e.version_key] && <><Paragraph>{plainText(e.notes ?? '') || 'No edition notes supplied by Sefaria.'}</Paragraph><Text selectable style={{ color: colors.muted }}>{e.versionSource}</Text></>}
        <Button title={`Sample ${e.versionTitle}`} secondary disabled={busy} onPress={() => { setSampleEdition(e.version_key); setSample(null); setTab('CONTENTS'); }} />
      </View>)}</ScrollView>
    </Card>}
    {inspection && <Card><SectionTitle>Sample for administrator review</SectionTitle><Paragraph>Previewing does not approve a work or edition and does not create accepted AI evidence. Global exclusions still apply.</Paragraph>
      <Paragraph>Edition: {choices.find(e => e.version_key === sampleEdition)?.versionTitle ?? 'Choose “Sample” beside an edition in Hebrew & translations.'}</Paragraph>
      <Field label="Sample reference" value={ref} onChangeText={value => { setRef(value); setSample(null); }} maxLength={300} />
      <Button title={busy ? 'Loading…' : 'Load sample'} disabled={busy || !sampleEdition || !ref.trim()} onPress={() => { void act(async () => { setSample(null); setSample(await previewEdition(work.id, sampleEdition!, ref)); }); }} />
      {sample && <><Paragraph>ADMIN PREVIEW · {sample.reference}{'\n'}{sample.version_title} · {String(sample.provenance.license ?? 'Unspecified license')}</Paragraph><Text selectable style={{ color: colors.ink, fontSize: 19, lineHeight: 31, writingDirection: sample.language === 'he' ? 'rtl' : 'ltr' }}>{sample.text}</Text></>}
    </Card>}
  </View>;
}
