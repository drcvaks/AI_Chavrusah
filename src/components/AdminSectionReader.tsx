import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { readableSections, type ContentSection, type EditionChoice, type ReviewColumn, type SectionReview } from '../domain/library';
import { reviewLibrarySection } from '../services/library';
import { Button, Card, colors, Field, Notice, Paragraph } from './ui';
import { Choice, SectionTitle } from './learning-ui';
import { messageOf } from '../services/auth/controller';
import { orderReviewEditions } from '../domain/edition-hints';
import { EditionUsageHint } from './EditionUsageHint';

interface Props {
  workId: string; title: string; contents: ContentSection[]; editions: EditionChoice[]; active: boolean;
  hebrewKey: string | null; englishKey: string | null; onSelect: (family: 'hebrew' | 'english', key: string | null) => void;
  onAllow: (key: string, allowed: boolean) => void; onDefault: (key: string) => void;
  onSave: () => void; onDiscard: () => void; dirty: boolean; blocked: boolean; saving: boolean;
  saveError: string | null; saveMessage: string | null;
  shortlistKeys?:string[];
}
export function AdminSectionReader(props: Props) {
  const { contents, editions, hebrewKey, englishKey } = props; const { height } = useWindowDimensions();
  const sections = useMemo(() => readableSections(contents), [contents]);
  const [reference, setReference] = useState(() => readableSections(contents)[0]?.reference ?? '');
  const [menu, setMenu] = useState<'sections' | 'hebrew' | 'english' | null>(null); const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false); const [mode, setMode] = useState<'BOTH' | 'HEBREW' | 'ENGLISH'>('BOTH'); const [fontSize, setFontSize] = useState(19);
  const [loaded, setLoaded] = useState<{ key: string; review?: SectionReview; error?: string } | null>(null); const [reload, setReload] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const requestKey = JSON.stringify([props.workId, reference, hebrewKey, englishKey, reload]);
  useEffect(() => {
    if (!props.active || !reference || (!hebrewKey && !englishKey)) return;
    let active = true;
    const timer = setTimeout(() => {
      void reviewLibrarySection(props.workId, reference, hebrewKey, englishKey).then(review => { if (active) { setLoaded({ key: requestKey, review }); scroll.current?.scrollTo({ y: 0, animated: false }); } })
        .catch(error => { if (active) setLoaded({ key: requestKey, error: messageOf(error) }); });
    }, 120);
    return () => { active = false; clearTimeout(timer); };
  }, [props.active, props.workId, reference, hebrewKey, englishKey, requestKey]);
  const current = sections.findIndex(section => section.reference === reference);
  const he = editions.find(e => e.version_key === hebrewKey); const en = editions.find(e => e.version_key === englishKey);
  const result = loaded?.key === requestKey ? loaded : null;
  const review = result?.review;
  const rows = Array.from(new Set([...(review?.hebrew?.segments ?? []), ...(review?.english?.segments ?? [])].map(s => s.number))).sort((a, b) => a - b);
  const heText = new Map(review?.hebrew?.segments.map(s => [s.number, s.text])); const enText = new Map(review?.english?.segments.map(s => [s.number, s.text]));
  function open(value: typeof menu) { setSearch(''); setMenu(value); }
  function chooseSection(value: string) { setReference(value); setMenu(null); scroll.current?.scrollTo({ y: 0, animated: false }); }
  function editionControl(family: 'hebrew' | 'english', edition?: EditionChoice) {
    const label = family === 'hebrew' ? 'Hebrew text' : 'English translation';
    return <View style={{ flex: 1, minWidth: 220, gap: 8 }}>
      <Button title={`${label}: ${edition?.versionTitle ?? 'Choose edition'}`} secondary onPress={() => open(family)} />
      {edition&&<EditionUsageHint edition={edition}/>}
      {edition && <><Text style={{ color: colors.muted, fontSize: 13 }}>{edition.license} · {edition.preferred ? 'Default' : edition.allowed ? 'Allowed alternative' : 'Review only · not allowed for learning'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Choice label={`Allow reviewed ${family} edition`} selected={edition.allowed} disabled={props.blocked || props.saving} onPress={() => props.onAllow(edition.version_key, !edition.allowed)} />
          <Button title={`Set ${family} default`} secondary disabled={props.blocked || props.saving || edition.preferred} onPress={() => props.onDefault(edition.version_key)} /></View></>}
    </View>;
  }
  function columnHeader(label: string, column: ReviewColumn | null | undefined, edition: EditionChoice | undefined) {
    return <View style={{ flex: 1, padding: 10, gap: 5 }}><Text style={{ color: colors.ink, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{column?.version_title ?? edition?.versionTitle ?? 'No edition selected'}</Text>
      {column?.error && <Notice error>{column.error}</Notice>}
    </View>;
  }
  const body = <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}><SectionTitle>{props.title} · Section review</SectionTitle>
      <Button title={focused ? 'Return to library' : 'Focus reader'} secondary onPress={() => setFocused(x => !x)} /></View>
    <Text style={{ color: colors.muted, fontSize: 13 }}>ADMIN REVIEW · Previewing creates no approval or learning evidence. Saving an allowed edition also approves this book.</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <Button title="Previous section" secondary disabled={current <= 0} onPress={() => chooseSection(sections[current - 1].reference)} />
      <View style={{ flex: 1, minWidth: 170 }}><Button title={reference || 'Choose chapter / section'} onPress={() => open('sections')} /></View>
      <Button title="Next section" secondary disabled={current < 0 || current >= sections.length - 1} onPress={() => chooseSection(sections[current + 1].reference)} />
      <Text style={{ color: colors.muted }}>{current >= 0 ? `${current + 1} / ${sections.length}` : ''}</Text>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{editionControl('hebrew', he)}{editionControl('english', en)}</View>
    {props.blocked && <Notice>Save or discard work selections before changing edition permissions.</Notice>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <Button title={props.saving ? 'Saving…' : 'Save edition choices'} disabled={!props.dirty || props.blocked || props.saving} onPress={props.onSave} />
      <Button title="Discard edition changes" secondary disabled={!props.dirty || props.saving} onPress={props.onDiscard} />
      <Text style={{ color: colors.muted }}>{props.dirty ? 'Unsaved choices' : 'Choices saved'}</Text>
    </View>
    {props.saveError && <Notice error>{props.saveError}</Notice>}{props.saveMessage && <Notice>{props.saveMessage}</Notice>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      {(['BOTH', 'HEBREW', 'ENGLISH'] as const).map(value => <Choice key={value} label={value === 'BOTH' ? 'Both languages' : value === 'HEBREW' ? 'Hebrew only' : 'English only'} selected={mode === value} onPress={() => setMode(value)} />)}
      <Button title="Smaller text" secondary disabled={fontSize <= 15} onPress={() => setFontSize(size => size - 2)} /><Button title="Larger text" secondary disabled={fontSize >= 29} onPress={() => setFontSize(size => size + 2)} />
      <Button title="Reload section" secondary disabled={!reference || (!he && !en)} onPress={() => setReload(x => x + 1)} />
    </View>
    {result?.error && <Notice error>{result.error}</Notice>}
    {!reference && <Notice>No section contents are available for this work.</Notice>}
    {reference && !he && !en && <Notice>Choose an edition above to review the complete section.</Notice>}
    {reference && (he || en) && !result && <Paragraph>Loading complete section…</Paragraph>}
    <ScrollView ref={scroll} nestedScrollEnabled stickyHeaderIndices={[0]} style={{ maxHeight: focused ? Math.max(300, height - 440) : Math.max(320, Math.min(620, height * 0.55)), borderWidth: 1, borderColor: colors.line, borderRadius: 10 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', direction: 'ltr', backgroundColor: colors.paper, borderBottomWidth: 1, borderColor: colors.line }}>
        {mode !== 'ENGLISH' && columnHeader('Hebrew · עברית', review?.hebrew, he)}{mode !== 'HEBREW' && columnHeader('English', review?.english, en)}
      </View>
      {review && rows.map(number => <View key={number} style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'stretch', backgroundColor: number % 2 ? colors.white : '#FAF9F5', borderBottomWidth: 1, borderColor: colors.line }}>
        {mode !== 'ENGLISH' && <View testID={`hebrew-segment-${number}`} style={{ flex: 1, padding: 14, minWidth: 0, borderRightWidth: mode === 'BOTH' ? 1 : 0, borderColor: colors.line }}><Text style={{ color: colors.muted, fontSize: 12, textAlign: 'right' }}>{number}</Text>
          <Text selectable style={{ color: heText.get(number)?.trim() ? colors.ink : colors.muted, fontSize, lineHeight: fontSize * 1.7, writingDirection: 'rtl', textAlign: 'right' }}>{heText.get(number)?.trim() ? heText.get(number) : he ? 'No text supplied for this segment.' : 'Choose a Hebrew edition.'}</Text></View>}
        {mode !== 'HEBREW' && <View testID={`english-segment-${number}`} style={{ flex: 1, padding: 14, minWidth: 0 }}><Text style={{ color: colors.muted, fontSize: 12 }}>{number}</Text>
          <Text selectable style={{ color: enText.get(number)?.trim() ? colors.ink : colors.muted, fontSize, lineHeight: fontSize * 1.7, writingDirection: 'ltr', textAlign: 'left' }}>{enText.get(number)?.trim() ? enText.get(number) : en ? 'No translation supplied for this segment.' : 'Choose an English translation.'}</Text></View>}
      </View>)}
      {review && !rows.length && <View style={{ padding: 18 }}><Notice>No text is available for these edition choices. Check the messages above or choose another edition.</Notice></View>}
    </ScrollView>
    {review && <Text style={{ color: colors.muted, fontSize: 12 }}>{reference} · {rows.length} returned segment positions. Aligned by Sefaria segment numbers; missing text stays empty. No other edition is used to fill gaps.</Text>}
  </View>;
  const menuBody = <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}><View style={{ padding: 20, gap: 12, flex: 1 }}>
    <SectionTitle>{menu === 'sections' ? 'Choose chapter / section' : menu === 'hebrew' ? 'Choose Hebrew text' : 'Choose English translation'}</SectionTitle><Button title="Close selection menu" secondary onPress={() => setMenu(null)} />
    <Field label="Find chapter, section or edition" value={search} onChangeText={setSearch} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
      {menu === 'sections' ? sections.filter(section => `${section.reference} ${section.label}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(section => <Button key={section.reference} title={section.reference} secondary={section.reference !== reference} onPress={() => chooseSection(section.reference)} />)
        : <>{menu === 'english' && <Button title="No English translation" secondary onPress={() => { props.onSelect('english', null); setMenu(null); }} />}
          {orderReviewEditions(editions.filter(edition => edition.languageFamilyName === menu && `${edition.versionTitle} ${edition.hebrewTitle ?? ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())),props.shortlistKeys).map(edition => <View key={edition.version_key} style={{ gap: 6, paddingVertical:4 }}><Button title={edition.versionTitle} secondary={edition.version_key !== (menu === 'hebrew' ? hebrewKey : englishKey)} onPress={() => { props.onSelect(menu as 'hebrew' | 'english', edition.version_key); setMenu(null); }} /><EditionUsageHint edition={edition}/><Text style={{ color: colors.muted }}>{props.shortlistKeys?.includes(edition.version_key)?'TorahLM shortlist · ':''}{edition.license} · {edition.preferred ? 'Default choice' : edition.allowed ? 'Allowed' : 'Review only'}</Text></View>)}</>}
    </ScrollView>
  </View></SafeAreaView>;
  return <>
    {!focused && <Card>{body}</Card>}
    <Modal visible={focused || !!menu} animationType="slide" onRequestClose={() => { if (menu) setMenu(null); else setFocused(false); }}>
      {menu ? menuBody : <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}><ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">{body}</ScrollView></SafeAreaView>}
    </Modal>
  </>;
}
