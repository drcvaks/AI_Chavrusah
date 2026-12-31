import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { readableSections, type ContentSection, type EditionChoice, type ReviewColumn, type SectionReview } from '../domain/library';
import { reviewLibrarySection } from '../services/library';
import { Card, colors, CompactButton, Field, Notice, Paragraph } from './ui';
import { useContentDimensions } from './ContentViewport';
import { Choice } from './learning-ui';
import { messageOf } from '../services/auth/controller';
import { orderReviewEditions } from '../domain/edition-hints';
import { EditionUsageHint } from './EditionUsageHint';
import { FormattedPassage } from './FormattedPassage';

interface Props {
  workId: string; title: string; contents: ContentSection[]; editions: EditionChoice[]; active: boolean;
  hebrewKey: string | null; englishKey: string | null; onSelect: (family: 'hebrew' | 'english', key: string | null) => void;
  onAllow: (key: string, allowed: boolean) => void; onDefault: (key: string) => void;
  onSave: () => void; onDiscard: () => void; dirty: boolean; blocked: boolean; saving: boolean;
  saveError: string | null; saveMessage: string | null;
  shortlistKeys?: string[];
}

export function AdminSectionReader(props: Props) {
  const { contents, editions, hebrewKey, englishKey } = props;
  const windowSize = useWindowDimensions();
  const canvas = useContentDimensions();
  const height = windowSize.height;
  const [panelWidth,setPanelWidth]=useState<number|null>(null);
  const sections = useMemo(() => readableSections(contents), [contents]);
  const [reference, setReference] = useState(() => readableSections(contents)[0]?.reference ?? '');
  const [menu, setMenu] = useState<'sections' | 'hebrew' | 'english' | null>(null);
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const wide = (focused ? windowSize.width : panelWidth ?? canvas.width) >= 620;
  const [mode, setMode] = useState<'BOTH' | 'HEBREW' | 'ENGLISH'>('BOTH');
  const [fontSize, setFontSize] = useState(20);
  const [loaded, setLoaded] = useState<{ key: string; review?: SectionReview; error?: string } | null>(null);
  const [reload, setReload] = useState(0);
  const scroll = useRef<ScrollView>(null);

  const requestKey = JSON.stringify([props.workId, reference, hebrewKey, englishKey, reload]);
  useEffect(() => {
    if (!props.active || !reference || (!hebrewKey && !englishKey)) return;
    let active = true;
    const timer = setTimeout(() => {
      void reviewLibrarySection(props.workId, reference, hebrewKey, englishKey)
        .then(review => {
          if (active) {
            setLoaded({ key: requestKey, review });
            scroll.current?.scrollTo({ y: 0, animated: false });
          }
        })
        .catch(error => { if (active) setLoaded({ key: requestKey, error: messageOf(error) }); });
    }, 120);
    return () => { active = false; clearTimeout(timer); };
  }, [props.active, props.workId, reference, hebrewKey, englishKey, requestKey]);

  const current = sections.findIndex(section => section.reference === reference);
  const he = editions.find(e => e.version_key === hebrewKey);
  const en = editions.find(e => e.version_key === englishKey);
  const result = loaded?.key === requestKey ? loaded : null;
  const review = result?.review;
  const rows = Array.from(new Set([...(review?.hebrew?.segments ?? []), ...(review?.english?.segments ?? [])].map(s => s.number))).sort((a, b) => a - b);
  const heText = new Map(review?.hebrew?.segments.map(s => [s.number, s]));
  const enText = new Map(review?.english?.segments.map(s => [s.number, s]));

  function open(value: typeof menu) { setSearch(''); setMenu(value); }
  function chooseSection(value: string) { setReference(value); setMenu(null); scroll.current?.scrollTo({ y: 0, animated: false }); }

  function editionCard(family: 'hebrew' | 'english', edition?: EditionChoice) {
    const label = family === 'hebrew' ? 'HEBREW TEXT' : 'ENGLISH TRANSLATION';
    return (
      <View
        style={{
          flex: 1,
          minWidth: 230,
          backgroundColor: colors.paper,
          borderRadius: 11,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 12,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, color: colors.muted }}>{label}</Text>
          <CompactButton title="Change ▾" variant="outline" onPress={() => open(family)} />
        </View>
        <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink }}>
          {edition?.versionTitle ?? 'None selected'}
        </Text>
        {edition && (
          <>
            <EditionUsageHint edition={edition} />
            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
              {edition.license} · {edition.preferred ? 'Default' : edition.allowed ? 'Allowed' : 'Preview only'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <Choice
                label={edition.allowed ? 'Allowed' : 'Allow edition'}
                selected={edition.allowed}
                disabled={props.blocked || props.saving}
                onPress={() => props.onAllow(edition.version_key, !edition.allowed)}
              />
              <CompactButton
                title={edition.preferred ? '★ Default' : 'Set default'}
                variant={edition.preferred ? 'tint' : 'outline'}
                disabled={props.blocked || props.saving || edition.preferred}
                onPress={() => props.onDefault(edition.version_key)}
              />
            </View>
          </>
        )}
      </View>
    );
  }

  function columnHeader(label: string, column: ReviewColumn | null | undefined, edition: EditionChoice | undefined) {
    return (
      <View style={{ flex: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 2 }}>
        <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 13 }}>{label}</Text>
        <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 11.5 }}>
          {column?.version_title ?? edition?.versionTitle ?? 'No edition selected'}
        </Text>
        {column?.error && <Notice error>{column.error}</Notice>}
      </View>
    );
  }

  const body = (
    <View onLayout={event=>{if(!focused)setPanelWidth(event.nativeEvent.layout.width);}} style={{ gap: 12 }}>
      {/* Header Row */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{props.title}</Text>
          <View style={{ backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentBorder, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
            <Text style={{ color: colors.accent, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 }}>ADMIN PREVIEW</Text>
          </View>
        </View>
        <CompactButton
          title={focused ? 'Exit full screen' : 'Expand reader'}
          variant="tint"
          onPress={() => setFocused(x => !x)}
        />
      </View>

      {/* Compact Navigation & Display Toolbar */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 230 }}>
          <CompactButton
            title="‹"
            accessibilityLabel="Previous section"
            disabled={current <= 0}
            onPress={() => chooseSection(sections[current - 1].reference)}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => open('sections')}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 140,
              height: 34,
              paddingHorizontal: 12,
              borderRadius: 9,
              borderWidth: 1,
              borderColor: colors.lineStrong,
              backgroundColor: pressed ? colors.tint : colors.white,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
            })}
          >
            <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>
              {reference || 'Choose section'}
            </Text>
            <Text style={{ fontSize: 11, color: colors.muted }}>
              {current >= 0 ? `${current + 1}/${sections.length} ` : ''}▾
            </Text>
          </Pressable>
          <CompactButton
            title="›"
            accessibilityLabel="Next section"
            disabled={current < 0 || current >= sections.length - 1}
            onPress={() => chooseSection(sections[current + 1].reference)}
          />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: colors.line }}>
            {(['HEBREW', 'BOTH', 'ENGLISH'] as const).map(value => {
              const active = mode === value;
              const text = value === 'HEBREW' ? 'עב' : value === 'BOTH' ? 'Bi' : 'En';
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setMode(value)}
                  style={{ paddingHorizontal: 9, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.ink : 'transparent' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.white : colors.muted }}>{text}</Text>
                </Pressable>
              );
            })}
          </View>
          <CompactButton title="A−" accessibilityLabel="Smaller text" disabled={fontSize <= 15} onPress={() => setFontSize(s => s - 2)} />
          <CompactButton title="A+" accessibilityLabel="Larger text" disabled={fontSize >= 29} onPress={() => setFontSize(s => s + 2)} />
          <CompactButton title="Reload" variant="ghost" disabled={!reference || (!he && !en)} onPress={() => setReload(x => x + 1)} />
        </View>
      </View>

      {/* Side-by-side Edition Controls */}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 10 }}>
        {editionCard('hebrew', he)}
        {editionCard('english', en)}
      </View>

      {props.blocked && <Notice>Save or discard work selections on the left before changing edition permissions.</Notice>}

      {/* Inline Dirty Save Bar */}
      {props.dirty && (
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
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>Unsaved edition changes</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <CompactButton title="Discard" disabled={props.saving} onPress={props.onDiscard} />
            <CompactButton
              title={props.saving ? 'Saving…' : 'Save edition choices'}
              variant="primary"
              disabled={props.blocked || props.saving}
              onPress={props.onSave}
            />
          </View>
        </View>
      )}

      {props.saveError && <Notice error>{props.saveError}</Notice>}
      {props.saveMessage && <Notice>{props.saveMessage}</Notice>}
      {result?.error && <Notice error>{result.error}</Notice>}
      {!reference && <Notice>No section contents are available for this work.</Notice>}
      {reference && !he && !en && <Notice>Choose an edition above to review the complete section.</Notice>}
      {reference && (he || en) && !result && <Paragraph>Loading complete section…</Paragraph>}

      {/* Bilingual Reading Table */}
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        stickyHeaderIndices={[0]}
        style={{
          maxHeight: focused ? Math.max(340, height - 360) : Math.max(340, Math.min(620, height * 0.56)),
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: 12,
          backgroundColor: colors.white,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: 'row', direction: 'ltr', backgroundColor: colors.sidebar, borderBottomWidth: 1, borderColor: colors.line }}>
          {mode !== 'ENGLISH' && columnHeader('Hebrew · עברית', review?.hebrew, he)}
          {mode !== 'HEBREW' && columnHeader('English', review?.english, en)}
        </View>
        {review && rows.map(number => (
          <View
            key={number}
            style={{
              flexDirection: 'row',
              direction: 'ltr',
              alignItems: 'stretch',
              backgroundColor: number % 2 ? colors.white : '#FAFBFD',
              borderBottomWidth: 1,
              borderColor: colors.line,
            }}
          >
            {mode !== 'ENGLISH' && (
              <View testID={`hebrew-segment-${number}`} style={{ flex: 1, padding: 16, gap: 8, minWidth: 0, borderRightWidth: mode === 'BOTH' ? 1 : 0, borderColor: colors.line }}>
                <Text style={{ color: colors.subtle, fontSize: 11.5, fontWeight: '600', textAlign: 'right' }}>{number}</Text>
                {heText.get(number)?.text.trim()
                  ? <FormattedPassage text={heText.get(number)!.text} format={heText.get(number)?.format} rtl fontSize={fontSize} />
                  : <Paragraph>{he ? 'No text supplied for this segment.' : 'Choose a Hebrew edition.'}</Paragraph>}
              </View>
            )}
            {mode !== 'HEBREW' && (
              <View testID={`english-segment-${number}`} style={{ flex: 1, padding: 16, gap: 8, minWidth: 0 }}>
                <Text style={{ color: colors.subtle, fontSize: 11.5, fontWeight: '600' }}>{number}</Text>
                {enText.get(number)?.text.trim()
                  ? <FormattedPassage text={enText.get(number)!.text} format={enText.get(number)?.format} fontSize={fontSize} />
                  : <Paragraph>{en ? 'No translation supplied for this segment.' : 'Choose an English translation.'}</Paragraph>}
              </View>
            )}
          </View>
        ))}
        {review && !rows.length && (
          <View style={{ padding: 18 }}>
            <Notice>No text is available for these edition choices. Check the messages above or choose another edition.</Notice>
          </View>
        )}
      </ScrollView>

      {review && (
        <Text style={{ color: colors.subtle, fontSize: 11.5 }}>
          {reference} · {rows.length} segment positions · Previewing creates no learning evidence.
        </Text>
      )}
    </View>
  );

  const menuBody = (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ padding: 20, gap: 12, flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={{ fontSize: 19, fontWeight: '800', color: colors.ink }}>
            {menu === 'sections' ? 'Choose chapter / section' : menu === 'hebrew' ? 'Choose Hebrew text' : 'Choose English translation'}
          </Text>
          <CompactButton title="Close" onPress={() => setMenu(null)} />
        </View>
        <Field label="Search" value={search} onChangeText={setSearch} placeholder="Filter by chapter or edition title…" />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
          {menu === 'sections' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {sections
                .filter(section => `${section.reference} ${section.label}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
                .map(section => {
                  const selected = section.reference === reference;
                  return (
                    <CompactButton
                      key={section.reference}
                      title={section.reference}
                      active={selected}
                      onPress={() => chooseSection(section.reference)}
                    />
                  );
                })}
            </View>
          ) : (
            <>
              {menu === 'english' && (
                <CompactButton
                  title="No English translation"
                  variant="ghost"
                  onPress={() => { props.onSelect('english', null); setMenu(null); }}
                  style={{ alignSelf: 'flex-start' }}
                />
              )}
              {orderReviewEditions(
                editions.filter(edition => edition.languageFamilyName === menu && `${edition.versionTitle} ${edition.hebrewTitle ?? ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())),
                props.shortlistKeys,
              ).map(edition => {
                const selected = edition.version_key === (menu === 'hebrew' ? hebrewKey : englishKey);
                return (
                  <Pressable
                    key={edition.version_key}
                    accessibilityRole="button"
                    onPress={() => { props.onSelect(menu as 'hebrew' | 'english', edition.version_key); setMenu(null); }}
                    style={({ pressed }) => ({
                      backgroundColor: selected ? colors.tintStrong : pressed ? colors.tint : colors.white,
                      borderWidth: 1,
                      borderColor: selected ? colors.ink : colors.line,
                      borderRadius: 11,
                      padding: 13,
                      gap: 5,
                    })}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>{edition.versionTitle}</Text>
                    <EditionUsageHint edition={edition} />
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {props.shortlistKeys?.includes(edition.version_key) ? 'TorahLM shortlist · ' : ''}
                      {edition.license} · {edition.preferred ? 'Default' : edition.allowed ? 'Allowed' : 'Review only'}
                    </Text>
                  </Pressable>
                );
              })}
            </>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );

  return (
    <>
      {!focused && <Card style={{ padding: 16 }}>{body}</Card>}
      <Modal visible={focused || !!menu} animationType="slide" onRequestClose={() => { if (menu) setMenu(null); else setFocused(false); }}>
        {menu ? menuBody : (
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
            <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 1280, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
              {body}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </>
  );
}
