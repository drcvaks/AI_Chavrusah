import { useContentDimensions } from './ContentViewport';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { editions, readingContents, readingNavigation } from '../services/library';
import { readableSections, type ContentSection, type Edition, type ReadingNavigation } from '../domain/library';
import type { ReadingTab } from '../domain/reader';
import { colors, CompactButton, Notice, Paragraph } from './ui';
import { messageOf } from '../services/auth/controller';
import { StructuredSectionPicker } from './StructuredSectionPicker';
import { supportsReadingNavigation } from '../domain/structured-navigation';
import { groupApprovedWorks, type ReadingWork, type SourceKind } from '../domain/source-browser';

export interface SourceOpenOptions { newTab?: boolean; background?: boolean }
export type { ReadingWork } from '../domain/source-browser';

export function SourceComposer({
 visible,
 works,
 sessionId,
 initial,
 startWork,
 passages = [],
 defaultStep = 'CHAPTERS',
 onClose,
 onOpen,
}: {
 visible: boolean;
 works: ReadingWork[];
 sessionId: string;
 initial: ReadingTab | null;
 startWork?: ReadingWork | null;
 passages?: string[];
 defaultStep?: 'CHAPTERS' | 'VERSES';
 onClose: () => void;
 onOpen: (value: Omit<ReadingTab, 'id' | 'hitIds' | 'scrollY'>, options?: SourceOpenOptions) => boolean;
}) {
 const { width } = useContentDimensions();
 const wide = width >= 900;
 const bookCols = width >= 1100 ? 4 : width >= 760 ? 3 : 2;
 const bookBasis = `${(100 / bookCols) - 1.6}%` as const;

 // Step 1 (Book Picker) state
 const [bookQuery, setBookQuery] = useState('');
 const [bookLimit,setBookLimit]=useState(80);
 const [kind, setKind] = useState<SourceKind>('ALL');
 const [activeRoot, setActiveRoot] = useState<string | null>(null);

 // Step 2 (Chapter/Verse & Approved Editions) state
 const [work, setWork] = useState<ReadingWork | null>(() => works.find(w => w.id === initial?.workId) ?? startWork ?? null);
 const [choices, setChoices] = useState<Edition[]>([]);
 const [contents, setContents] = useState<ContentSection[]>([]);
 const [reference, setReference] = useState(initial?.reference ?? '');
 const [hebrew, setHebrew] = useState<Edition | null>(null);
 const [english, setEnglish] = useState<Edition | null>(null);
 const [openInBackground, setOpenInBackground] = useState(false);
 const [showExactRef, setShowExactRef] = useState(false);
 const [busy, setBusy] = useState(!!initial || !!startWork);
 const [error, setError] = useState<string | null>(null);
 const [queued, setQueued] = useState('');
 const request = useRef(0);
 const [navigation,setNavigation]=useState<ReadingNavigation|undefined>(),[navigationLoading,setNavigationLoading]=useState(false),[navigationError,setNavigationError]=useState<string|null>(null);

 const grouped = useMemo(
  () => groupApprovedWorks(works, bookQuery, kind, activeRoot),
  [works, bookQuery, kind, activeRoot],
 );

 async function load(w: ReadingWork, existing: ReadingTab | null, epoch: number) {
  try {
   const [allowed, sections] = await Promise.all([editions(w.id, sessionId), readingContents(w.id, sessionId)]);
   if (request.current !== epoch) return;
   setWork(w);
   setChoices(allowed);
   setContents(sections);setNavigation(undefined);setNavigationError(null);
   if(supportsReadingNavigation(w.title,sections)){setNavigationLoading(true);void readingNavigation(w.id,sessionId).then(value=>{if(request.current===epoch)setNavigation(value);}).catch(e=>{if(request.current===epoch)setNavigationError(messageOf(e));}).finally(()=>{if(request.current===epoch)setNavigationLoading(false);});}else setNavigationLoading(false);
   setReference(existing?.reference ?? readableSections(sections)[0]?.reference ?? '');
   const pick = (family: string, edition: Edition | null | undefined) =>
    allowed.find(e => e.versionTitle === edition?.versionTitle && e.language === edition?.language && (family === 'english' ? e.languageFamilyName !== 'hebrew' : e.languageFamilyName === family))
    ?? allowed.find(e => e.languageFamilyName === family && e.preferred)
    ?? allowed.find(e => e.languageFamilyName === family)
    ?? (family === 'english' ? allowed.find(e => e.languageFamilyName !== 'hebrew') : null)
    ?? null;
   setHebrew(existing && existing.hebrew === null ? null : pick('hebrew', existing?.hebrew));
   setEnglish(existing && existing.english === null ? null : pick('english', existing?.english));
  } catch (e) {
   if (request.current === epoch) setError(messageOf(e));
  } finally {
   if (request.current === epoch) setBusy(false);
  }
 }

 async function chooseBook(w: ReadingWork, existing: ReadingTab | null = null) {
  const epoch = ++request.current;
  setWork(w);
  setChoices([]);
  setContents([]);setNavigation(undefined);setNavigationError(null);setNavigationLoading(false);
  setBusy(true);
  setError(null);
  setQueued('');
  setReference(existing?.reference ?? '');
  await load(w, existing, epoch);
 }

 useEffect(() => {
  if (!visible) return;
  let active = true;
  if (initial || startWork) {
   const w = works.find(item => item.id === (initial?.workId ?? startWork?.id));
   if (w) void load(w, initial, ++request.current);
   else void Promise.resolve().then(() => { if (active) { setError('This work is no longer in your approved library.'); setBusy(false); } });
  }
  const currentRequest = request;
  return () => { active = false; currentRequest.current++; };
  // A new opening starts a fresh, policy-checked edition selection.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [visible, initial?.id, startWork?.id, sessionId, works]);

 const bookCount=grouped.groups.reduce((sum,g)=>sum+g.works.length,0);
 const visibleGroups=useMemo(()=>grouped.groups.flatMap((g,index)=>{const preceding=grouped.groups.slice(0,index).reduce((sum,previous)=>sum+previous.works.length,0);const shown=g.works.slice(0,Math.max(0,bookLimit-preceding));return shown.length?[{...g,works:shown}]:[];}),[grouped,bookLimit]);

 const hebrewEditions = useMemo(() => choices.filter(e => e.languageFamilyName === 'hebrew'), [choices]);
 const englishEditions = useMemo(() => choices.filter(e => e.languageFamilyName !== 'hebrew'), [choices]);
 const related = useMemo(() => (work ? works.filter(w => w.base_titles?.includes(work.title)) : []), [work, works]);
 const sectionCount = useMemo(() => readableSections(contents).length, [contents]);
 const referenceExample = readableSections(contents)[0]?.reference ?? work?.title ?? 'reference';
 const isTalmud = contents.some(section=>/ \d+[ab]$/.test(section.reference));
 const isTanakh = !!work?.paths?.some(p => p[0] === 'Tanakh');

 function openReference(ref: string, forceBackground?: boolean) {
  if (!work || (!hebrew && !english) || error) return;
  const trimmed = ref.trim();
  if (!trimmed) return;
  const bg = forceBackground ?? openInBackground;
  const ok = onOpen(
   { workId: work.id, title: work.title, reference: trimmed, hebrew, english },
   bg ? { newTab: true, background: true } : undefined,
  );
  if (bg && ok) setQueued(trimmed);
 }

 return (
  <View testID="source-chooser" style={{ flex: 1, backgroundColor: colors.paper }}>
   <SafeAreaView edges={['bottom']} style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
    {!work ? (
     /* ==================== STEP 1: APPROVED BOOKS GRID ==================== */
     <View style={{ flex: 1 }}>
      {/* Clean Search Bar Header (Inspired by Screenshot 1) */}
      <View style={{ backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, paddingHorizontal: wide ? 24 : 14, paddingVertical: 14, gap: 12 }}>
       <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: 10, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 12, height: 42, gap: 8 }}>
         <Text style={{ fontSize: 16, color: colors.muted }}>⌕</Text>
         <TextInput
          accessibilityLabel="Find an approved book or commentary"
          value={bookQuery}
          onChangeText={value=>{setBookQuery(value);setBookLimit(80);}}
          placeholder="Find an approved book, tractate, or commentary…"
          placeholderTextColor={colors.subtle}
          style={{ flex: 1, fontSize: 15, color: colors.ink }}
         />
         {!!bookQuery && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear book search" onPress={() => setBookQuery('')}>
           <Text style={{ color: colors.muted, fontSize: 15, fontWeight: '600', paddingHorizontal: 4 }}>×</Text>
          </Pressable>
         )}
        </View>
        <CompactButton title="Close" accessibilityLabel="Close source chooser" onPress={onClose} style={{ height: 40, paddingHorizontal: 14 }} />
       </View>

       {/* Filter + Dynamic Approved Category Jump Bar */}
       <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: colors.line }}>
         {(['ALL', 'PRIMARY', 'COMMENTARY'] as const).map(value => {
          const active = kind === value;
          return (
           <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => { setKind(value); setActiveRoot(null);setBookLimit(80); }}
            style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: active ? colors.ink : 'transparent' }}
           >
            <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.white : colors.muted }}>
             {value === 'ALL' ? 'All' : value === 'PRIMARY' ? 'Primary' : 'Commentaries'}
            </Text>
           </Pressable>
          );
         })}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
         <Pressable
          accessibilityRole="button"
          onPress={() => {setActiveRoot(null);setBookLimit(80);}}
          style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: !activeRoot ? colors.tintStrong : 'transparent' }}
         >
          <Text style={{ fontSize: 11.5, fontWeight: '700', letterSpacing: 0.7, color: !activeRoot ? colors.ink : colors.muted, textTransform: 'uppercase' }}>
           All ({works.length})
          </Text>
         </Pressable>
         {grouped.roots.map(root => {
          const active = activeRoot === root;
          return (
           <Pressable
            key={root}
            accessibilityRole="button"
            onPress={() => {setActiveRoot(active ? null : root);setBookLimit(80);}}
            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: active ? colors.tintStrong : 'transparent' }}
           >
            <Text style={{ fontSize: 11.5, fontWeight: '700', letterSpacing: 0.7, color: active ? colors.ink : colors.muted, textTransform: 'uppercase' }}>
             {root}
            </Text>
           </Pressable>
          );
         })}
        </ScrollView>
       </View>
      </View>

      {/* Multi-Column Approved Books Grid */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: wide ? 24 : 14, gap: 22, maxWidth: 1160, width: '100%', alignSelf: 'center', paddingBottom: 40 }}>
       {!works.length && (
        <View style={{ backgroundColor: colors.white, padding: 24, borderRadius: 14, borderWidth: 1, borderColor: colors.line, gap: 8 }}>
         <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>No approved works yet</Text>
         <Paragraph>Ask your administrator to approve works and editions in the Source Library before reading.</Paragraph>
        </View>
       )}
       {!!works.length && !grouped.groups.length && (
        <Paragraph>No approved works match &ldquo;{bookQuery}&rdquo;. Try another title or clear filters.</Paragraph>
       )}
       {visibleGroups.map(group => (
        <View key={group.key} style={{ gap: 10 }}>
         <Text style={{ fontSize: 11.5, fontWeight: '700', letterSpacing: 1.1, color: colors.accent, textTransform: 'uppercase' }}>
          {group.title}
         </Text>
         <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {group.works.map(item => {
           const isCurrent = initial?.workId === item.id;
           return (
            <Pressable
             key={item.id}
             accessibilityRole="button"
             accessibilityLabel={`${item.title} ${item.he_title}`}
             onPress={() => { void chooseBook(item); }}
             style={({ pressed }) => ({
              flexBasis: bookBasis,
              flexGrow: 1,
              maxWidth: wide ? 275 : undefined,
              minHeight: 50,
              paddingHorizontal: 14,
              paddingVertical: 11,
              borderRadius: 11,
              borderWidth: 1,
              borderColor: isCurrent ? colors.ink : pressed ? colors.lineStrong : colors.line,
              backgroundColor: isCurrent ? colors.tintStrong : pressed ? colors.tint : colors.white,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
             })}
            >
             <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: isCurrent ? '700' : '600', color: colors.ink }}>
              {item.title}
             </Text>
             {!!item.he_title && (
              <Text numberOfLines={1} style={{ fontSize: 13, color: colors.muted, writingDirection: 'rtl' }}>
               {item.he_title}
              </Text>
             )}
            </Pressable>
           );
          })}
         </View>
        </View>
       ))}
       {bookCount>bookLimit&&<CompactButton title={`Show more approved books (${bookCount-bookLimit} remaining)`} onPress={()=>setBookLimit(n=>n+80)}/>}
      </ScrollView>
     </View>
    ) : (
     /* ==================== STEP 2: CHAPTER/VERSE GRID + APPROVED EDITIONS ==================== */
     <View style={{ flex: 1 }}>
      {/* Clean Book Header (Inspired by Screenshot 2) */}
      <View style={{ backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, paddingHorizontal: wide ? 24 : 14, paddingVertical: 12, gap: 10 }}>
       <View style={{ flexDirection: 'row', flexWrap:'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
         <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to approved books"
          onPress={() => { request.current++;setChoices([]);setContents([]);setNavigation(undefined);setNavigationLoading(false);setBusy(false);setWork(null); setError(null); setQueued(''); }}
          style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 9, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.tint : colors.paper, alignItems: 'center', justifyContent: 'center' })}
         >
          <Text style={{ fontSize: 18, color: colors.ink, fontWeight: '600' }}>←</Text>
         </Pressable>
         <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
           <Text numberOfLines={1} style={{ fontSize: 19, fontWeight: '700', color: colors.ink }}>{work.title}</Text>
           {!!work.he_title && <Text numberOfLines={1} style={{ fontSize: 16, color: colors.muted, writingDirection: 'rtl' }}>{work.he_title}</Text>}
          </View>
          <Text style={{ fontSize: 12, color: colors.muted }}>
           {busy ? 'Loading approved chapters & editions…' : `${contents.length} ${isTanakh ? 'chapters' : isTalmud ? 'daf sides' : 'section groups'}${sectionCount!==contents.length?` · ${sectionCount} sections`:''} · Approved library`}
          </Text>
         </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
         <CompactButton
          title={openInBackground ? '✓ For later' : '+ For later'}
          accessibilityLabel="Open selected section for later"
          active={openInBackground}
          variant={openInBackground ? 'primary' : 'outline'}
          onPress={() => setOpenInBackground(x => !x)}
         />
         <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close source chooser"
          onPress={onClose}
          style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 9, backgroundColor: pressed ? colors.tint : 'transparent', alignItems: 'center', justifyContent: 'center' })}
         >
          <Text style={{ fontSize: 20, color: colors.muted }}>×</Text>
         </Pressable>
        </View>
       </View>

       {/* Approved Editions Strip ("READ IN" style from Screenshot 2) */}
       {!busy && (!!hebrewEditions.length || !!englishEditions.length) && (
        <View style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 10, gap: 8 }}>
         {!!hebrewEditions.length && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
           <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, color: colors.muted, width: 64, textTransform: 'uppercase' }}>
            Hebrew
           </Text>
           <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <EditionPill label="Off" selected={!hebrew} onPress={() => setHebrew(null)} />
            {hebrewEditions.map(e => (
             <EditionPill
              key={e.version_key ?? e.versionTitle}
              label={`${e.versionTitle}${e.preferred ? ' ★' : ''}`}
              selected={hebrew?.versionTitle === e.versionTitle}
              onPress={() => setHebrew(e)}
             />
            ))}
           </ScrollView>
          </View>
         )}
         {!!englishEditions.length && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
           <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, color: colors.muted, width: 64, textTransform: 'uppercase' }}>
            English
           </Text>
           <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <EditionPill label="Off" selected={!english} onPress={() => setEnglish(null)} />
            {englishEditions.map(e => (
             <EditionPill
              key={e.version_key ?? e.versionTitle}
              label={`${e.versionTitle}${e.preferred ? ' ★' : ''}`}
              selected={english?.versionTitle === e.versionTitle}
              onPress={() => setEnglish(e)}
             />
            ))}
           </ScrollView>
          </View>
         )}
        </View>
       )}
      </View>

      {/* Main Chapter / Verse Grid Body */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: wide ? 24 : 14, gap: 18, maxWidth: 1040, width: '100%', alignSelf: 'center', paddingBottom: 40 }}>
       {error && <Notice error>{error}</Notice>}
       {!!queued && <Notice>{queued} opened in a background tab. Your current reading place is kept.</Notice>}
       {!busy && !hebrew && !english && !error && (
        <Notice error>Select at least one approved Hebrew or English edition above to open a passage.</Notice>
       )}

       {!busy && !error && (
        <View style={{ backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: wide ? 20 : 14, gap: 14 }}>
         <StructuredSectionPicker
          title={work.title}
          navigation={navigation}
          loading={navigationLoading}
          error={navigationError}
          onRetry={()=>{const epoch=request.current;setNavigationLoading(true);setNavigationError(null);void readingNavigation(work.id,sessionId).then(value=>{if(epoch===request.current)setNavigation(value);}).catch(e=>{if(epoch===request.current)setNavigationError(messageOf(e));}).finally(()=>{if(epoch===request.current)setNavigationLoading(false);});}}
          contents={contents}
          selected={reference}
          passages={initial?.workId === work.id ? passages : []}
          defaultTab={initial?.workId === work.id ? defaultStep : 'CHAPTERS'}
          verseLabels={isTanakh}
          onSelect={ref => {
           setReference(ref);
           openReference(ref);
          }}
         />

         {/* Subtle exact-reference jump toggle for power users */}
         <View style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 10, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
           <Pressable accessibilityRole="button" accessibilityLabel="Enter exact reference" onPress={() => setShowExactRef(x => !x)}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.muted }}>
             {showExactRef ? '▾ Hide exact reference input' : `▸ Jump to exact reference (e.g. ${referenceExample})`}
            </Text>
           </Pressable>
           {!!initial && (
            <CompactButton
             title="Apply editions to current section"
             variant="primary"
             disabled={!reference.trim() || (!hebrew && !english)}
             onPress={() => openReference(reference, false)}
            />
           )}
          </View>
          {showExactRef && (
           <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <TextInput
             accessibilityLabel="Chapter, section or exact reference"
             value={reference}
             onChangeText={setReference}
             maxLength={300}
             placeholder={`e.g. ${referenceExample}`}
             placeholderTextColor={colors.subtle}
             style={{ flex: 1, minWidth: 200, height: 38, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 8, paddingHorizontal: 12, backgroundColor: colors.paper, fontSize: 14, color: colors.ink }}
            />
            <CompactButton
             title="Open"
             accessibilityLabel="Open source"
             variant="primary"
             disabled={!reference.trim() || (!hebrew && !english)}
             onPress={() => openReference(reference, false)}
            />
            <CompactButton
             title="Open for later"
             disabled={!reference.trim() || (!hebrew && !english)}
             onPress={() => openReference(reference, true)}
            />
           </View>
          )}
         </View>
        </View>
       )}

       {/* Approved Commentaries on this Work */}
       {!busy && !!related.length && (
        <View style={{ backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: wide ? 18 : 14, gap: 10 }}>
         <Text style={{ fontSize: 11.5, fontWeight: '700', letterSpacing: 1, color: colors.accent, textTransform: 'uppercase' }}>
          Approved Commentaries on {work.title}
         </Text>
         <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {related.map(w => (
           <CompactButton
            key={w.id}
            title={w.title}
            variant="outline"
            onPress={() => { void chooseBook(w); }}
           />
          ))}
         </View>
        </View>
       )}
      </ScrollView>
     </View>
    )}
   </SafeAreaView>
  </View>
 );
}

function EditionPill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
 return (
  <Pressable
   accessibilityRole="radio"
   accessibilityState={{ selected }}
   onPress={onPress}
   style={{
    paddingHorizontal: 11,
    maxWidth:280,
    minHeight:36,
    justifyContent:'center',
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: selected ? colors.ink : colors.line,
    backgroundColor: selected ? colors.tintStrong : colors.white,
   }}
  >
   <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: selected ? '700' : '500', color: selected ? colors.ink : colors.muted }}>
    {label}
   </Text>
  </Pressable>
 );
}
