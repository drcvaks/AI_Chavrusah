import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { availableWorks, editions, retrieveLibrary } from '../../../../services/library';
import { getSourceHistory, reopenSource } from '../../../../services/sources';
import { preferredEdition, type Edition } from '../../../../domain/library';
import type { SourceHit, SavedSource } from '../../../../domain/sources';
import { messageOf } from '../../../../services/auth/controller';
import { Button, Card, colors, Eyebrow, Field, Heading, Notice, Paragraph, Screen } from '../../../../components/ui';
import { SectionTitle, Choice } from '../../../../components/learning-ui';
export default function SefariaSources() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [works, setWorks] = useState<{ id: string; title: string; he_title: string }[]>([]); const [query, setQuery] = useState(''); const [workId, setWorkId] = useState<string | null>(null);
  const [versions, setVersions] = useState<Edition[]>([]); const [edition, setEdition] = useState<Edition | null>(null); const [reference, setReference] = useState('');
  const [showEditions, setShowEditions] = useState(true); const [editionQuery, setEditionQuery] = useState(''); const [editionOffset, setEditionOffset] = useState(0);
  const [history, setHistory] = useState<SavedSource[]>([]); const [hit, setHit] = useState<SourceHit | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [reload, setReload] = useState(0);
  useFocusEffect(useCallback(() => { let active = true; setHit(null); setWorkId(null); setVersions([]); setEdition(null); setError(null);
    void Promise.all([availableWorks(), getSourceHistory(id)]).then(([catalog, saved]) => { if (active) { setWorks(catalog); setHistory(saved.filter(s => !s.is_mock)); } }).catch(e => { if (active) setError(messageOf(e)); });
    return () => { active = false; };
  // Reload always discards displayed text and refreshes current permissions.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reload]));
  async function act(fn: () => Promise<void>) { setBusy(true); setHit(null); setError(null); try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } }
  const filtered = works.filter(w => (w.title + ' ' + w.he_title).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const selected = works.find(w => w.id === workId);
  const matchingEditions = versions.filter(v => `${v.versionTitle} ${v.languageFamilyName} ${v.language}`.toLocaleLowerCase().includes(editionQuery.toLocaleLowerCase()));
  return <Screen><Eyebrow>APPROVED SOURCE LIBRARY</Eyebrow><Heading>Sefaria sources</Heading>
    <Paragraph>Read exact retrieved passages from the administrator’s selected library. A retrieved citation establishes the text and edition; it does not verify an interpretation or practical conclusion.</Paragraph>
    <Button title="Recheck approved library" secondary disabled={busy} onPress={() => setReload(x => x + 1)} />
    {error && <Notice error>{error}</Notice>}
    <Field label="Find an approved work" value={query} onChangeText={setQuery} />
    <Paragraph>{works.length} approved works with allowed editions. Showing up to 20 matches; narrow your search.</Paragraph>
    {!works.length && <Notice>No works are available yet. The administrator must select works and their allowed editions in Source Library.</Notice>}
    {filtered.slice(0, 20).map(w => <Choice key={w.id} label={`${w.title} · ${w.he_title}`} selected={workId === w.id} disabled={busy} onPress={() => { void act(async () => { setWorkId(w.id); setVersions([]); setEdition(null); setShowEditions(false); setEditionQuery(''); setEditionOffset(0); setReference(''); const allowed = await editions(w.id, id); setVersions(allowed); setEdition(preferredEdition(allowed)); }); }} />)}
    {selected && <Card><SectionTitle>{selected.title}</SectionTitle><Paragraph>Only administrator-selected editions appear here. The preferred Hebrew text is selected first; use the English default below to switch to translation.</Paragraph>
      {!busy && !versions.length && <Notice>No editions are currently available under the source policy. Recheck the library or ask the administrator to select editions.</Notice>}
      {versions.filter(v => v.preferred).map(v => <Button key={v.version_key ?? v.versionTitle} title={`Default ${v.languageFamilyName}`} secondary disabled={busy || edition === v} onPress={() => { setEdition(v); setHit(null); setShowEditions(false); }} />)}
      {edition && <><Paragraph>{edition.versionTitle} · {edition.languageFamilyName} · {edition.license}</Paragraph><Button title={showEditions ? 'Hide edition choices' : 'Change edition'} secondary disabled={busy} onPress={() => setShowEditions(x => !x)} /></>}
      {showEditions && <><Field label="Filter editions by title or language" value={editionQuery} onChangeText={text => { setEditionQuery(text); setEditionOffset(0); }} />
      <Paragraph>{matchingEditions.length} matching editions · showing up to 12</Paragraph>
      {matchingEditions.slice(editionOffset, editionOffset + 12).map(v => <Choice key={v.language + v.versionTitle} label={`${v.versionTitle} · ${v.language} · ${v.license}`} selected={edition === v} disabled={busy} onPress={() => { setEdition(v); setShowEditions(false); setHit(null); }} />)}
      <Button title="Previous editions" secondary disabled={editionOffset === 0} onPress={() => setEditionOffset(x => Math.max(0, x - 12))} /><Button title="Next editions" secondary disabled={editionOffset + 12 >= matchingEditions.length} onPress={() => setEditionOffset(x => x + 12)} /></>}
      <Field label="Exact Sefaria reference" value={reference} onChangeText={setReference} placeholder={`${selected.title} 1:1`} maxLength={300} />
      <Button title="Retrieve approved passage" disabled={busy || !edition || !reference.trim()} onPress={() => { void act(async () => { const result = await retrieveLibrary(workId!, id, reference, edition!); setHit(result); setHistory((await getSourceHistory(id)).filter(s => !s.is_mock)); }); }} />
    </Card>}
    {hit && <Card><SectionTitle>{hit.canonical_ref}</SectionTitle><Paragraph>{hit.title} · {hit.version_title} · {hit.language}{`\n`}Retrieved {new Date(hit.retrieved_at).toLocaleString()}</Paragraph>
      <Text selectable style={{ color: colors.ink, fontSize: 19, lineHeight: 32, writingDirection: hit.language === 'he' ? 'rtl' : 'ltr' }}>{hit.retrieved_text}</Text>
      <Paragraph>License: {String(hit.provenance_metadata.license ?? 'Unspecified')}{`\n`}Edition source: {String(hit.provenance_metadata.version_source ?? '')}{`\n`}Approval record: {hit.library_approval_id}{`\n`}Version policy key: {String(hit.provenance_metadata.version_policy_key ?? '')}</Paragraph>
      <Paragraph>Access checked on return. Reopening checks current approval and exclusions. Already delivered text cannot be remotely retracted.</Paragraph>
    </Card>}
    <SectionTitle>Saved Sefaria passages</SectionTitle>{history.map(saved => <Card key={saved.id}><Paragraph>{saved.canonical_ref}{`\n`}Current access: {saved.decision.state} · {saved.decision.reason}</Paragraph><Button title={`Reopen ${saved.canonical_ref}`} secondary disabled={busy} onPress={() => { void act(async () => { setHit(await reopenSource(id, saved.id)); }); }} /></Card>)}
  </Screen>;
}
