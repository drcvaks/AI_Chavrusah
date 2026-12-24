import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { inspectLibraryWork, saveEditionChoices } from '../services/library';
import type { EditionChoice, LibraryCategory, LibraryWork, WorkInspection } from '../domain/library';
import { plainText } from '../../supabase/functions/_shared/library/catalog';
import { messageOf } from '../services/auth/controller';
import { Button, Card, colors, Field, Notice, Paragraph } from './ui';
import { Choice, SectionTitle } from './learning-ui';
import { AdminSectionReader } from './AdminSectionReader';
import { EditionShortlist } from './EditionShortlist';
import { EditionUsageHint } from './EditionUsageHint';
import { orderReviewEditions } from '../domain/edition-hints';
import { BulkEditionReview } from './BulkEditionReview';

export function LibraryInspector({ work, categories, policyRevision, blocked, onSaved, onDirty, onReview,onSetApproval }: { work: LibraryWork; categories:LibraryCategory[]; policyRevision: number; blocked: boolean; onSaved: () => Promise<void>; onDirty: (dirty: boolean) => void; onReview: () => void;onSetApproval:(approved:boolean,revision:number)=>Promise<void> }) {
  const [inspection, setInspection] = useState<WorkInspection | null>(null); const [choices, setChoices] = useState<EditionChoice[]>([]);
  const [tab, setTab] = useState<'ABOUT' | 'CONTENTS' | 'EDITIONS'>('ABOUT');
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  const [language, setLanguage] = useState('hebrew'); const [search, setSearch] = useState(''); const [editionInfo, setEditionInfo] = useState<Record<string, boolean>>({});
  const [hebrewKey, setHebrewKey] = useState<string | null>(null); const [englishKey, setEnglishKey] = useState<string | null>(null);
  const [shortlistKeys,setShortlistKeys]=useState<string[]>([]);
  const dirty = !!inspection && JSON.stringify(choices.map(e => [e.version_key, e.allowed, e.preferred])) !== JSON.stringify(inspection.editions.map(e => [e.version_key, e.allowed, e.preferred]));
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => {
    let active = true;
    void inspectLibraryWork(work.id).then(data => { if (active) {
      setInspection(data); setChoices(data.editions);
      setLanguage(data.editions.some(e => e.languageFamilyName === 'hebrew') ? 'hebrew' : 'english');
      setHebrewKey(data.editions.find(e => e.preferred && e.languageFamilyName === 'hebrew')?.version_key ?? data.editions.find(e => e.languageFamilyName === 'hebrew')?.version_key ?? null);
      setEnglishKey(data.editions.find(e => e.preferred && e.languageFamilyName === 'english')?.version_key ?? null);
    } }).catch(e => { if (active) setError(messageOf(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [work.id]);
  // Refresh a changed saved revision without remounting the reader or losing its
  // current chapter/edition choices. A dirty draft retains its conflict check.
  useEffect(() => {
    if (!inspection || policyRevision <= inspection.revision || dirty || busy) return;
    let active = true;
    void inspectLibraryWork(work.id).then(data => { if (active) { setInspection(data); setChoices(data.editions); } }).catch(e => { if (active) setError(messageOf(e)); });
    return () => { active = false; };
  }, [work.id, policyRevision, inspection, dirty, busy]);
  async function act(fn: () => Promise<void>) { setBusy(true); setError(null); setNotice(null); try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } }
  function edit(key: string, allowed: boolean, preferred = false) {
    const edition = choices.find(e => e.version_key === key);
    setChoices(current => current.map(e => e.version_key === key ? { ...e, allowed, preferred: preferred && allowed } : preferred && e.languageFamilyName === edition?.languageFamilyName ? { ...e, preferred: false } : e));
    if (preferred && allowed) { if (edition?.languageFamilyName === 'hebrew') setHebrewKey(key); if (edition?.languageFamilyName === 'english') setEnglishKey(key); }
  }
  function selectEdition(family: 'hebrew' | 'english', key: string | null) { if (family === 'hebrew') setHebrewKey(key); else setEnglishKey(key); }
  function save() { if (!inspection) return; void act(async () => {
    await saveEditionChoices(work.id, inspection.revision, choices);
    const current = await inspectLibraryWork(work.id); setInspection(current); setChoices(current.editions);
    await onSaved(); setNotice(choices.some(e=>e.allowed)?'Book and allowed editions saved. Your current review section is retained.':'Edition choices saved. No editions are available for learning.');
  }); }
  function discard() { if (inspection) setChoices(inspection.editions); setError(null); setNotice(null); }
  const languages = [...new Set(choices.map(e => e.languageFamilyName))].sort((a, b) => (a === 'hebrew' ? -1 : a === 'english' ? 0 : 1) - (b === 'hebrew' ? -1 : b === 'english' ? 0 : 1) || a.localeCompare(b));
  const filtered = orderReviewEditions(choices.filter(e => (language === 'ALL' || e.languageFamilyName === language) && `${e.versionTitle} ${e.hebrewTitle}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())),shortlistKeys);
  return <View style={{ gap: 16 }}>
    <Card><SectionTitle>{work.title}</SectionTitle><Paragraph>{work.he_title}{'\n'}{work.approved ? 'Book approved' : 'Book not approved'}{work.excluded ? ' · Globally excluded' : ''}</Paragraph>
      <Paragraph>{plainText(String(work.metadata.enShortDesc ?? ''))}</Paragraph>
      {inspection&&<><Paragraph>{choices.filter(e=>e.allowed).length} allowed editions · {work.approved?(choices.some(e=>e.allowed)?'Ready for learning unless blocked by policy':'Choose an allowed edition to enable learning'):'Saving an allowed edition also approves this book.'}</Paragraph>
        <Button title={work.approved?'Remove book approval':'Approve book for learning'} secondary disabled={blocked||busy||dirty||(!work.approved&&work.excluded)} onPress={()=>{void act(async()=>{await onSetApproval(!work.approved,Math.max(policyRevision,inspection.revision));const current=await inspectLibraryWork(work.id);setInspection(current);setChoices(current.editions);});}}/>
      </>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['ABOUT', 'CONTENTS', 'EDITIONS'] as const).map(value => <Choice key={value} label={value === 'ABOUT' ? 'Overview' : value === 'CONTENTS' ? 'Section reader' : 'Hebrew & translations'} selected={tab === value} onPress={() => setTab(value)} />)}</View>
    </Card>
    {loading && <Paragraph>Loading contents and edition metadata…</Paragraph>}{error && (tab !== 'CONTENTS' || !inspection) && <Notice error>{error}</Notice>}{notice && tab !== 'CONTENTS' && <Notice>{notice}</Notice>}
    {inspection && tab === 'ABOUT' && <Card><SectionTitle>Inside this work</SectionTitle><Paragraph>{plainText(String(inspection.metadata.enDesc ?? inspection.metadata.enShortDesc ?? 'No description supplied.'))}</Paragraph>
      <Paragraph>Authors: {Array.isArray(inspection.metadata.authors) ? inspection.metadata.authors.map(a => typeof a === 'object' && a ? [a.en, a.he].filter(Boolean).join(' · ') : String(a)).join(', ') || 'Not supplied' : 'Not supplied'}{'\n'}{inspection.contents.length} top-level chapters / sections · {choices.length} available editions · {choices.filter(e => e.allowed).length} allowed</Paragraph>
      <Paragraph>Default Hebrew: {choices.find(e => e.preferred && e.languageFamilyName === 'hebrew')?.versionTitle ?? 'Not selected'}{'\n'}Default English: {choices.find(e => e.preferred && e.languageFamilyName === 'english')?.versionTitle ?? 'Not selected'}</Paragraph>
      <Button title="Read full sections in Hebrew and English" onPress={() => setTab('CONTENTS')} /><Button title="Choose Hebrew text and translations" secondary onPress={() => setTab('EDITIONS')} />
      {!work.approved && !work.current_approval_id && <Button title="Mark reviewed without approving work" secondary disabled={blocked || busy || dirty} onPress={onReview} />}
    </Card>}
    {inspection&&<EditionShortlist workId={work.id} editions={choices} onLoaded={setShortlistKeys} onReview={(family,key)=>{selectEdition(family,key);setTab('CONTENTS');}} />}
    {inspection&&<BulkEditionReview work={work} editions={inspection.editions} categories={categories} blocked={blocked||busy||dirty} onSaved={async()=>{await onSaved();const current=await inspectLibraryWork(work.id);setInspection(current);setChoices(current.editions);}}/>}
    {inspection && <View style={{ display: tab === 'CONTENTS' ? 'flex' : 'none' }}><AdminSectionReader workId={work.id} title={work.title} contents={inspection.contents} editions={choices} shortlistKeys={shortlistKeys} active={tab === 'CONTENTS'} hebrewKey={hebrewKey} englishKey={englishKey} onSelect={selectEdition}
      onAllow={(key, allowed) => edit(key, allowed, choices.find(e => e.version_key === key)?.preferred)} onDefault={key => edit(key, true, true)} onSave={save} onDiscard={discard} dirty={dirty} blocked={blocked} saving={busy} saveError={error} saveMessage={notice} /></View>}
    {inspection && tab === 'EDITIONS' && <Card><SectionTitle>Allowed editions</SectionTitle><Paragraph>Choose the Hebrew texts and translations this app may use. Saving any allowed edition also approves this book. Set one default per language. Editions allowed for other books appear first; they still need your approval here.</Paragraph>
      {blocked && <Notice>Save or discard the work selections on the left before editing editions.</Notice>}
      <Paragraph>{dirty ? 'Unsaved edition choices' : 'Edition choices saved'} · {choices.filter(e => e.allowed).length} allowed</Paragraph>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[...languages, 'ALL'].map(value => <Choice key={value} label={value === 'ALL' ? 'All languages' : value.charAt(0).toUpperCase() + value.slice(1)} selected={language === value} onPress={() => setLanguage(value)} />)}</View>
      <Field label="Find an edition" value={search} onChangeText={setSearch} />
      <Button title="Save edition choices" disabled={!dirty || busy || blocked} onPress={save} /><Button title="Discard edition changes" secondary disabled={busy || !dirty} onPress={discard} />
      <ScrollView nestedScrollEnabled style={{ maxHeight: 450 }}>{filtered.map(e => <View key={e.version_key} style={{ paddingVertical: 16, borderTopWidth: 1, borderColor: colors.line, gap: 10 }}>
        <Choice label={`Allow ${e.versionTitle}`} selected={e.allowed} disabled={busy || blocked} onPress={() => edit(e.version_key, !e.allowed, e.preferred)} />
        <EditionUsageHint edition={e}/>
        {e.hebrewTitle ? <Paragraph>{e.hebrewTitle}</Paragraph> : null}<Paragraph>{e.languageFamilyName} · {e.license}{'\n'}{e.preferred ? 'Default for this language' : e.allowed ? 'Allowed alternative' : 'Not allowed for learning'}</Paragraph>
        <Button title={e.preferred ? `Default ${e.languageFamilyName} edition` : `Use as default ${e.languageFamilyName}`} secondary disabled={busy || blocked || e.preferred} onPress={() => edit(e.version_key, true, true)} />
        <Button title={`About edition ${e.versionTitle}`} secondary onPress={() => setEditionInfo(current => ({ ...current, [e.version_key]: !current[e.version_key] }))} />
        {editionInfo[e.version_key] && <><Paragraph>{plainText(e.notes ?? '') || 'No edition notes supplied by Sefaria.'}</Paragraph><Text selectable style={{ color: colors.muted }}>{e.versionSource}</Text></>}
        {(e.languageFamilyName === 'hebrew' || e.languageFamilyName === 'english') && <Button title={`Read section in ${e.versionTitle}`} secondary onPress={() => { selectEdition(e.languageFamilyName as 'hebrew' | 'english', e.version_key); setTab('CONTENTS'); }} />}
      </View>)}</ScrollView>
    </Card>}
  </View>;
}
