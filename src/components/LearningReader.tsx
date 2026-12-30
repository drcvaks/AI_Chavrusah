import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, Text, useWindowDimensions, View, type NativeScrollEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { availableWorks, readingContents, retrieveLibrary } from '../services/library';
import { getSourceHistory, reopenSource } from '../services/sources';
import type { SavedSource, SourceHit } from '../domain/sources';
import type { ContentSection } from '../domain/library';
import { hitSegments, parseWorkspace, serializeWorkspace, type ReadingTab, type ReadingWorkspace } from '../domain/reader';
import { adjacentSection, containingSection, MAX_READING_PAGES, MAX_READING_TABS } from '../domain/reading-navigation';
import { SourceComposer, type ReadingWork } from './SourceComposer';
import { SourceEvidencePanel } from './SourceEvidencePanel';
import { InlineCommentaries } from './InlineCommentaries';
import { Button, colors, Notice, Paragraph } from './ui';
import { Choice } from './learning-ui';
import { messageOf } from '../services/auth/controller';
import { FormattedPassage } from './FormattedPassage';
import { SourceBrowser } from './SourceBrowser';
import { SourceSheetPanel } from './SourceSheetPanel';
import { SectionOutline } from './SectionOutline';
import { newReadingId, passageEntries, type SheetEntry } from '../domain/source-sheets';

type TabInput = Omit<ReadingTab, 'id' | 'hitIds' | 'scrollY'>;
type Page = { reference: string; hits: SourceHit[] };
function pageRows(page: Page) {
 const he = page.hits.find(h => h.language === 'he'), en = page.hits.find(h => h.language !== 'he');
 const hebrew = new Map(he ? hitSegments(he).map(s => [s.reference, s]) : []), english = new Map(en ? hitSegments(en).map(s => [s.reference, s]) : []);
 return [...new Set([...hebrew.keys(), ...english.keys()])].map(reference => ({ reference, hits: page.hits, he: hebrew.get(reference), en: english.get(reference) }));
}
function checkedPage(hits: SourceHit[], work: string, expected?: string): Page {
 if (!hits.length || hits.some(h => h.library_work_id !== work || h.canonical_ref !== hits[0].canonical_ref) || (expected && hits[0].canonical_ref !== expected)) throw new Error('The source no longer matches this position. Choose the passage again.');
 return { reference: hits[0].canonical_ref, hits };
}
function pointers(pages: Page[]) { return pages.map(p => ({ reference: p.reference, hitIds: p.hits.map(h => h.id) })); }
export function LearningReader({ actorId, sessionId }: { actorId: string; sessionId: string }) {
 const { width, height } = useWindowDimensions();
 const [workspace, setWorkspace] = useState<ReadingWorkspace>({ tabs: [], activeId: null }), [ready, setReady] = useState(false);
 const [works, setWorks] = useState<ReadingWork[]>([]), [history, setHistory] = useState<SavedSource[]>([]), [showHistory, setShowHistory] = useState(false);
 const [sheetPreview,setSheetPreview]=useState(false);
 const [libraryDrawer,setLibraryDrawer]=useState(false),[sheetMenuRequest,setSheetMenuRequest]=useState(0);
 const [libraryOpen, setLibraryOpen] = useState(true), [sheetOpen, setSheetOpen] = useState(false), [pending, setPending] = useState<SheetEntry[]>([]), [selected, setSelected] = useState<string[]>([]);
 const [composer, setComposer] = useState<'NEW' | 'EDIT' | null>(null), [startWork, setStartWork] = useState<ReadingWork | null>(null);
 const [view, setView] = useState<{ tabId: string; pages: Page[] } | null>(null), [contents, setContents] = useState<ContentSection[]>([]);
 const [positionReady,setPositionReady]=useState(false);
 const [busy, setBusy] = useState(false), [paging, setPaging] = useState<'NEXT' | 'PREVIOUS' | null>(null), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState(''), [reload, setReload] = useState(0);
 const [mode, setMode] = useState<'BOTH' | 'HEBREW' | 'ENGLISH'>('BOTH'), [options, setOptions] = useState(false), [fontSize, setFontSize] = useState(21), [navigator, setNavigator] = useState(false), [position, setPosition] = useState('');
 const [evidence, setEvidence] = useState<{ reference: string; hits: SourceHit[] } | null>(null);
 const request = useRef(0), pageLock = useRef(false), scroll = useRef<ScrollView>(null), tabStrip = useRef<ScrollView>(null), restored = useRef(false), scrollPosition = useRef(0), restoreTarget = useRef(0), focusTarget = useRef<string | null>(null);
 const rowOffsets = useRef(new Map<string, number>()), tabOffsets = useRef(new Map<string, number>()), anchor = useRef<{ reference: string; delta: number } | null>(null);
 const rowNodes=useRef(new Map<string,View>());
 const wasPreview=useRef(false);
 const contentHeight=useRef(0),viewportHeight=useRef(0);
 const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
 const storageKey = `reading-workspace:v1:${actorId}:${sessionId}`;
 const current = workspace.tabs.find(t => t.id === workspace.activeId);
 const pages = useMemo(() => view?.tabId === current?.id ? view?.pages ?? [] : [], [view, current?.id]);
 const pageItems = useMemo(() => pages.map(page => ({ page, rows: pageRows(page) })), [pages]);
 const rows = useMemo(() => pageItems.flatMap(p => p.rows), [pageItems]);
 const hits = pages.flatMap(p => p.hits), he = hits.find(h => h.language === 'he'), en = hits.find(h => h.language !== 'he');
 const hebrew = new Map(rows.filter(r => !!r.he).map(r => [r.reference, r.he!])), english = new Map(rows.filter(r => !!r.en).map(r => [r.reference, r.en!]));
 const references = rows.map(r => r.reference);
 const activePage = pageItems.find(p => p.rows.some(r => r.reference === position))?.page ?? pages[0], provenance = activePage?.hits[0]?.provenance_metadata;
 const sectionNext=activePage?adjacentSection(contents,activePage.reference,1):undefined,sectionPrevious=activePage?adjacentSection(contents,activePage.reference,-1):undefined;
 const navigation={...provenance,next_section:sectionNext===undefined?provenance?.next_section:sectionNext,previous_section:sectionPrevious===undefined?provenance?.previous_section:sectionPrevious};
 const docked = width >= 1450, sheetOnly = sheetOpen && (!docked||sheetPreview), sidebar = width >= 760 && libraryOpen;
 const wide = width - (sidebar ? 280 : 0) - (docked && sheetOpen && !sheetPreview ? 390 : 0) >= 700;
 const changeTab = useCallback((tab: ReadingTab) => setWorkspace(w => ({ ...w, tabs: w.tabs.map(t => t.id === tab.id ? tab : t) })), []);
 useEffect(() => { let active = true; const clock = request; void AsyncStorage.getItem(storageKey).then(raw => { if (active) { setWorkspace(parseWorkspace(raw)); setReady(true); } }).catch(() => { if (active) { setReady(true); setError('Reading positions could not be restored.'); } }); return () => { active = false; clock.current++; }; }, [storageKey]);
 useEffect(() => { const clock = scrollTimer; return () => { if (clock.current) clearTimeout(clock.current); }; }, []);
 useEffect(() => { if (!ready) return; const handle = setTimeout(() => { void AsyncStorage.setItem(storageKey, serializeWorkspace(workspace)).catch(() => setError('Your reading position could not be saved.')); }, 250); return () => clearTimeout(handle); }, [workspace, ready, storageKey]);
 useFocusEffect(useCallback(() => { setView(null); setEvidence(null); setReload(n => n + 1); return () => { request.current++; setView(null); setEvidence(null); setSheetOpen(false); }; }, []));
 useEffect(() => { const sub = AppState.addEventListener('change', state => { request.current++; setView(null); setEvidence(null); pageLock.current = false; if (state === 'active') setReload(n => n + 1); }); return () => sub.remove(); }, []);
 useEffect(() => { let active = true; void availableWorks().then(values => { if (active) setWorks(values); }).catch(e => { if (active) setError(messageOf(e)); }); void getSourceHistory(sessionId).then(values => { if (active) setHistory(values.filter(s => !s.is_mock)); }).catch(() => {}); return () => { active = false; }; }, [sessionId, reload]);
 /* eslint-disable react-hooks/set-state-in-effect -- Clear externally authorized text when its permission context changes. */
 useEffect(() => {
  const epoch = ++request.current; setPositionReady(false);setView(null); setEvidence(null); setSelected([]); setContents([]); setError(null); setPaging(null); pageLock.current = false;
  rowOffsets.current.clear(); anchor.current = null; restored.current = false; scrollPosition.current = current?.scrollY ?? 0; restoreTarget.current = current?.scrollY ?? 0; focusTarget.current = current?.scrollY ? null : current?.positionRef ?? current?.reference ?? null; setPosition(current?.positionRef ?? current?.reference ?? '');
  if (!ready || !current) { setBusy(false); return; } setBusy(true); const tab = current;
  async function load() {
   const sections = await readingContents(tab.workId, sessionId); let loaded: Page[];
   if (tab.pages?.length) loaded = await Promise.all(tab.pages.map(async p => checkedPage(await Promise.all(p.hitIds.map(id => reopenSource(sessionId, id))), tab.workId, p.reference)));
   else if (tab.hitIds.length) loaded = [checkedPage(await Promise.all(tab.hitIds.map(id => reopenSource(sessionId, id))), tab.workId, tab.reference)];
   else { const reference = containingSection(sections, tab.reference)?.reference ?? tab.reference; loaded = [checkedPage(await Promise.all([tab.hebrew, tab.english].filter(e => !!e).map(e => retrieveLibrary(tab.workId, sessionId, reference, e!))), tab.workId)]; }
   if (request.current !== epoch) return;
   setContents(sections); setView({ tabId: tab.id, pages: loaded }); setBusy(false); changeTab({ ...tab, reference: loaded[0].reference, hitIds: loaded[0].hits.map(h => h.id), pages: pointers(loaded) });
   void getSourceHistory(sessionId).then(values => { if (request.current === epoch) setHistory(values.filter(s => !s.is_mock)); }).catch(() => {});
  }
  void load().catch(e => { if (request.current === epoch) { setView(null); setError(messageOf(e)); setBusy(false); } }); const clock = request; return () => { clock.current++; };
 // Window metadata is output; explicit navigation increments reload.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [current?.id, current?.hebrew?.versionTitle, current?.english?.versionTitle, ready, sessionId, reload, changeTab]);
 /* eslint-enable react-hooks/set-state-in-effect */
 useEffect(() => { if (workspace.activeId) tabStrip.current?.scrollTo({ x: Math.max(0, (tabOffsets.current.get(workspace.activeId) ?? 0) - 12), animated: false }); }, [workspace.activeId,width]);

 const previewChanged=useCallback((value:boolean)=>{if(wasPreview.current&&!value&&sheetOpen){setPositionReady(false);restoreTarget.current=scrollPosition.current;focusTarget.current=null;restored.current=false;rowOffsets.current.clear();}wasPreview.current=value;setSheetPreview(value);},[sheetOpen]);
 function remember(y = scrollPosition.current, reference = position) { if (current) setWorkspace(w => ({ ...w, tabs: w.tabs.map(t => t.id === current.id ? { ...t, scrollY: y, positionRef: reference || t.positionRef } : t) })); }
 function openTab(value: TabInput, replace = false, background = false) {
  if (!replace && workspace.tabs.length >= MAX_READING_TABS) { setError('All 10 tabs are in use. Close a tab before opening another.'); return false; }
  remember(); const tab: ReadingTab = { ...value, id: replace && current ? current.id : newReadingId(), hitIds: [], scrollY: 0, pages: undefined, positionRef: value.positionRef ?? value.reference };
  if (!background) { setComposer(null); setShowHistory(false); setView(null); setEvidence(null); setNavigator(false); setNotice(''); } else setNotice(`${value.reference} opened in a new tab for later.`);
  setError(null); setWorkspace(w => ({ tabs: replace ? w.tabs.map(t => t.id === tab.id ? tab : t) : [...w.tabs, tab], activeId: background && w.activeId ? w.activeId : tab.id })); if (replace) setReload(n => n + 1); return true;
 }
 function selectTab(id: string) { setComposer(null); setSheetOpen(false); setShowHistory(false); setNavigator(false); if (id === current?.id) {resumeReading();return;} remember(); setView(null); setEvidence(null); setNotice(''); setWorkspace(w => ({ ...w, activeId: id })); }
 function closeTab(id: string) {
  if (id === current?.id) { setView(null); setEvidence(null); setComposer(null); }
  setWorkspace(w => { const index = w.tabs.findIndex(t => t.id === id), tabs = w.tabs.filter(t => t.id !== id); return { tabs, activeId: w.activeId === id ? tabs[Math.min(index, tabs.length - 1)]?.id ?? null : w.activeId }; });
 }
 function navigate(reference: unknown) { if (!current || typeof reference !== 'string') return; remember(); setNavigator(false); setComposer(null); setShowHistory(false); setView(null); changeTab({ ...current, reference, positionRef: reference, hitIds: [], pages: undefined, scrollY: 0 }); setReload(n => n + 1); }
 async function openSaved(saved: SavedSource) {
  if (workspace.tabs.length >= MAX_READING_TABS) { setError('Close a tab before opening another source.'); return; }
  const epoch = request.current; setBusy(true); setError(null);
  try { const hit = await reopenSource(sessionId, saved.id); if (request.current === epoch) openHits(hit.canonical_ref, [hit]); } catch (e) { if (request.current === epoch) setError(messageOf(e)); } finally { if (request.current === epoch) setBusy(false); }
 }
 function openHits(reference: string, values: SourceHit[]) {
  const first = values[0]; if (!first?.library_work_id) return;
  const edition = (hit: SourceHit | undefined) => hit ? { versionTitle: hit.version_title, language: hit.language, languageFamilyName: hit.language === 'he' ? 'hebrew' : 'english', license: String(hit.provenance_metadata.license ?? 'Unspecified'), versionSource: String(hit.provenance_metadata.version_source ?? '') } : null;
  if (openTab({ workId: first.library_work_id, title: first.title, reference, hebrew: edition(values.find(h => h.language === 'he')), english: edition(values.find(h => h.language !== 'he')) })) setSheetOpen(false);
 }
 const sheetTab = openHits;
 function resumeReading() {setPositionReady(false);restoreTarget.current=scrollPosition.current;focusTarget.current=null;restored.current=false;rowOffsets.current.clear();}
 function closeComposer(){resumeReading();setComposer(null);}
 function closeSheets(){if(!docked||sheetPreview)resumeReading();setSheetOpen(false);setPending([]);}

 function browse(work?: ReadingWork) { remember(); setStartWork(work ?? null); setComposer('NEW'); if(!docked||sheetPreview)setSheetOpen(false); setLibraryDrawer(width<760&&!work); setLibraryOpen(true); setNavigator(false); }
 function collect(refs: string[], values?: SourceHit[]) {
  try { setPending(values ? passageEntries(refs, values) : refs.flatMap(ref => { const row = rows.find(r => r.reference === ref); return row ? passageEntries([ref], row.hits) : []; })); setSheetOpen(true); setComposer(null); remember(); } catch (e) { setError(messageOf(e)); }
 }
 function neighbor(page:Page|undefined,direction:'NEXT'|'PREVIOUS'){if(!page)return null;const known=adjacentSection(contents,page.reference,direction==='NEXT'?1:-1);return known===undefined?page.hits[0]?.provenance_metadata[direction==='NEXT'?'next_section':'previous_section']:known;}
 async function loadAdjacent(direction: 'NEXT' | 'PREVIOUS', focus = false) {
  if (!current || !pages.length || busy || pageLock.current || anchor.current) return;
  const edge = direction === 'NEXT' ? pages[pages.length - 1] : pages[0], reference = neighbor(edge,direction);
  if (typeof reference !== 'string' || pages.some(p => p.reference === reference)) return;
  const removed = pages.length >= MAX_READING_PAGES ? (direction === 'NEXT' ? pages[0] : pages.at(-1)!) : null;
  if (removed && pageRows(removed).some(r => selected.includes(r.reference))) { setNotice('Add selected passages to a sheet or clear the selection before continuing further.'); return; }
  pageLock.current = true; setPaging(direction); setError(null); const epoch = request.current; let installed=false;
  try {
   const next = checkedPage(await Promise.all([current.hebrew, current.english].filter(e => !!e).map(e => retrieveLibrary(current.workId, sessionId, reference, e!))), current.workId);
   if (request.current !== epoch) return; if (pages.some(p => p.reference === next.reference)) return;
   const nextPages = direction === 'NEXT' ? [...pages, next].slice(-MAX_READING_PAGES) : [next, ...pages].slice(0, MAX_READING_PAGES);
   if (direction === 'PREVIOUS' || removed) { const retained=rows.filter(r=>!removed||!pageRows(removed).some(old=>old.reference===r.reference));const ref = retained.some(r => r.reference === position) ? position : retained[0]?.reference; const y = ref ? rowOffsets.current.get(ref) : undefined; if (ref && y !== undefined) anchor.current = { reference: ref, delta: scrollPosition.current - y }; }
   if (removed) for (const row of pageRows(removed)) rowOffsets.current.delete(row.reference);
   installed=true;setView({ tabId: current.id, pages: nextPages }); changeTab({ ...current, reference: nextPages[0].reference, hitIds: nextPages[0].hits.map(h => h.id), pages: pointers(nextPages), scrollY: scrollPosition.current, positionRef: position });
   if (focus) { focusTarget.current = (direction === 'NEXT' ? pageRows(next)[0] : pageRows(next).at(-1))?.reference ?? next.reference; restored.current = false; anchor.current = null; }
  } catch (e) { if (request.current === epoch) { setView(null); setEvidence(null); setError(messageOf(e)); } } finally { if (request.current === epoch) { if(!installed)pageLock.current = false; setPaging(null); } }
 }
 function maybeFill(){if(!composer&&!sheetOnly&&!busy&&restored.current&&pages.length>0&&pages.length<MAX_READING_PAGES&&contentHeight.current>0&&viewportHeight.current>0&&contentHeight.current<viewportHeight.current+60)void loadAdjacent('NEXT');}
 function restoreScroll() {
  if (composer||sheetOnly||anchor.current) return;
  if (restored.current || !pages.length) return;
  if (focusTarget.current && references.includes(focusTarget.current)) { const y = rowOffsets.current.get(focusTarget.current); if (y === undefined) return; restoreTarget.current = Math.max(0, y - 8); }
  if(!focusTarget.current&&references.length&&!rowOffsets.current.has(references[references.length-1]))return;
  restored.current = true;setPositionReady(true); scrollPosition.current = restoreTarget.current; scroll.current?.scrollTo({ y: restoreTarget.current, animated: false });maybeFill();
 }
 function rowLayout(reference: string, y: number) {
  if(composer||sheetOnly)return;
  rowOffsets.current.set(reference, y);
  if (anchor.current?.reference === reference) { const target = Math.max(0, y + anchor.current.delta); anchor.current = null; scrollPosition.current = target; scroll.current?.scrollTo({ y: target, animated: false }); remember(target, reference); }
  restoreScroll();
 }
 function jump(reference: string) { const y = rowOffsets.current.get(reference); if (y === undefined) { navigate(reference); return; } setNavigator(false); setPosition(reference); scrollPosition.current = Math.max(0, y - 8); scroll.current?.scrollTo({ y: scrollPosition.current, animated: true }); remember(scrollPosition.current, reference); }
 function onScroll(event: NativeScrollEvent) {
  if(composer||sheetOnly||!pages.length||!positionReady)return;
  const old = scrollPosition.current, y = Math.max(0, event.contentOffset.y); scrollPosition.current = y; let ref = position, best = -1;
  for (const [reference, top] of rowOffsets.current) if (top <= y + 70 && top >= best) { ref = reference; best = top; }
  if (ref !== position) setPosition(ref); if (scrollTimer.current) clearTimeout(scrollTimer.current); if (pages.length) scrollTimer.current = setTimeout(() => remember(y, ref), 200);
  if (!restored.current || anchor.current || composer || sheetOnly || showHistory) return;
  if (y > 30 && event.contentSize.height - y - event.layoutMeasurement.height < 450) void loadAdjacent('NEXT'); else if (old > 90 && y < 90 && y < old) void loadAdjacent('PREVIOUS');
 }
 function step(direction: -1 | 1) { const index = Math.max(0, references.indexOf(position)), next = references[index + direction]; if (next) jump(next); else void loadAdjacent(direction === 1 ? 'NEXT' : 'PREVIOUS', true); }
 // Web resize observation does not report position-only changes after a
 // prepend. Measure retained rows relative to the content after each commit.
 useLayoutEffect(()=>{
  if(composer||sheetOnly||!pages.length)return;
  let active=true;const epoch=request.current;const handle=scroll.current as (ScrollView&{getInnerViewRef?:()=>View|null})|null;const inner=handle?.getInnerViewRef?.()??handle?.getInnerViewNode();
  if(inner)for(const [reference,node] of rowNodes.current)node.measureLayout(inner,(_x,y)=>{if(active&&request.current===epoch)rowLayout(reference,y);},()=>{});
  return()=>{active=false;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[view,composer,sheetOnly,width,sheetOpen,sheetPreview,fontSize]);
 // eslint-disable-next-line react-hooks/exhaustive-deps -- Fill the measured viewport after an authorized page commits.
 useEffect(()=>{pageLock.current=false;maybeFill();},[view]);
 const headerReference = position || current?.positionRef || current?.reference;
 const currentWork = works.find(w => w.id === current?.workId);
 return <SafeAreaView testID="learning-workspace" style={{position:'absolute',top:0,bottom:0,left:0,right:0,overflow:'hidden',minHeight:0,backgroundColor:colors.paper}} edges={['left','right','bottom']}>
 <View testID="learning-header" style={{padding:width>=700?18:12,gap:10,borderBottomWidth:1,borderColor:colors.line}}>
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:10}}><View><Text style={{fontSize:width>=700?27:23,fontWeight:'700',color:colors.ink}}>Learning sources</Text><Text style={{fontSize:12,color:colors.muted,marginTop:4}}>{workspace.tabs.length} / {MAX_READING_TABS} tabs · Your workspace</Text></View><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Button title={width<700?"＋":"Add source"} accessibilityLabel="Add source" disabled={!ready||workspace.tabs.length>=MAX_READING_TABS} onPress={()=>browse()}/><Button title={width<700?"Sheets":"Source sheets"} accessibilityLabel="Source sheets" secondary onPress={()=>{remember();setComposer(null);setSheetOpen(true);setSheetMenuRequest(n=>n+1);}}/><Button title={width<760?'Library':libraryOpen?'Hide library':'Browse library'} accessibilityLabel={width<760?'Browse library':libraryOpen?'Hide library':'Browse library'} secondary onPress={()=>width<760?setLibraryDrawer(x=>!x):setLibraryOpen(x=>!x)}/></View></View>
 {!!workspace.tabs.length&&<ScrollView testID="learning-tabs" ref={tabStrip} style={{flexGrow:0,flexShrink:0}} horizontal showsHorizontalScrollIndicator contentContainerStyle={{gap:8}}>{workspace.tabs.map(tab=><View key={tab.id} onLayout={event=>{tabOffsets.current.set(tab.id,event.nativeEvent.layout.x);if(tab.id===current?.id)tabStrip.current?.scrollTo({x:Math.max(0,event.nativeEvent.layout.x-12),animated:false});}} style={{flexDirection:'row',alignItems:'center',backgroundColor:tab.id===current?.id?colors.ink:colors.white,borderRadius:10,borderWidth:1,borderColor:colors.line}}><Pressable accessibilityRole="tab" accessibilityLabel={`Read tab ${tab.title}`} aria-selected={tab.id===current?.id} accessibilityState={{selected:tab.id===current?.id}} onPress={()=>selectTab(tab.id)} style={{padding:12,maxWidth:230}}><Text numberOfLines={1} style={{color:tab.id===current?.id?colors.white:colors.ink,fontWeight:'600'}}>{tab.title}</Text><Text numberOfLines={1} style={{color:tab.id===current?.id?'#D5DFDA':colors.muted,fontSize:12}}>{tab.id===current?.id?headerReference:tab.positionRef??tab.reference}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Close tab ${tab.title}`} onPress={()=>closeTab(tab.id)} style={{padding:12}}><Text style={{color:tab.id===current?.id?colors.white:colors.ink}}>×</Text></Pressable></View>)}</ScrollView>}
 <View style={{minHeight:48}}>{current&&<View style={{flexDirection:'row',alignItems:'center',gap:8}}><Button title="‹" accessibilityLabel="Previous passage" secondary disabled={!!composer||sheetOnly||busy||!positionReady||!rows.length} onPress={()=>step(-1)}/><Pressable accessibilityRole="button" accessibilityLabel="Choose chapter or verse" disabled={!!composer||sheetOnly} accessibilityState={{disabled:!!composer||sheetOnly,expanded:navigator}} aria-expanded={navigator} onPress={()=>{setOptions(false);setNavigator(value=>!value);}} style={{flex:1,minWidth:0,maxWidth:650,minHeight:48,paddingHorizontal:14,paddingVertical:12,borderRadius:10,borderWidth:1,borderColor:colors.line,backgroundColor:colors.white,justifyContent:'center'}}><Text numberOfLines={1} style={{color:colors.ink,fontWeight:'600',fontSize:15}}>{width<700&&headerReference?.startsWith(current.title+' ')?headerReference.slice(current.title.length+1):headerReference} ▾</Text></Pressable><Button title="›" accessibilityLabel="Next passage" secondary disabled={!!composer||sheetOnly||busy||!positionReady||!rows.length} onPress={()=>step(1)}/><Pressable accessibilityRole="button" accessibilityLabel="Reading options" disabled={!!composer||sheetOnly} accessibilityState={{disabled:!!composer||sheetOnly}} onPress={()=>{setNavigator(false);setOptions(x=>!x);}} style={{padding:10,minHeight:44,justifyContent:'center'}}><Text style={{color:colors.accent}}>Aa</Text></Pressable></View>}
 </View>
 {navigator&&!composer&&!sheetOnly&&<ScrollView testID="passage-navigator" style={{maxHeight:Math.min(360,height*.42)}} contentContainerStyle={{gap:12,padding:8}}><SectionOutline passages={pageItems.find(p=>p.page===activePage)?.rows.map(r=>r.reference)} contents={contents} selected={headerReference??''} onSelect={jump} verseLabels={currentWork?.paths?.some(p=>p[0]==='Tanakh')}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button title="Previous section" secondary disabled={!navigation.previous_section} onPress={()=>navigate(navigation.previous_section)}/><Button title="Next section" secondary disabled={!navigation.next_section} onPress={()=>navigate(navigation.next_section)}/><Button title="Open this passage in new tab" secondary disabled={workspace.tabs.length>=MAX_READING_TABS} onPress={()=>{if(current&&headerReference)openTab({...current,reference:headerReference,positionRef:headerReference},false,true);}}/></View></ScrollView>}
 {options&&!composer&&!sheetOnly&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['BOTH','HEBREW','ENGLISH'] as const).map(value=><Choice key={value} label={value==='BOTH'?'Both languages':value==='HEBREW'?'Hebrew only':'English only'} selected={mode===value} onPress={()=>setMode(value)}/>)}<Button title="Smaller text" secondary disabled={fontSize<=15} onPress={()=>setFontSize(n=>n-2)}/><Button title="Larger text" secondary disabled={fontSize>=29} onPress={()=>setFontSize(n=>n+2)}/><Button title="Chapter & editions" secondary onPress={()=>{remember();setComposer('EDIT');}}/><Button title="Saved passages" secondary onPress={()=>{remember();setShowHistory(x=>!x);}}/><Button title="Select all passages" secondary disabled={!hits.length} onPress={()=>setSelected(rows.filter(r=>r.he?.text.trim()||r.en?.text.trim()).map(r=>r.reference))}/><Button title="Recheck approved library" secondary onPress={()=>{remember();setView(null);setReload(n=>n+1);}}/></View>}
 {!!selected.length&&!composer&&<View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap',padding:10,backgroundColor:'#E8EEE7',borderRadius:10}}><Text style={{color:colors.ink,fontWeight:'600'}}>{selected.length} selected</Text><Button title="Add selected to sheet" disabled={!hits.length} onPress={()=>collect(references.filter(r=>selected.includes(r)))}/><Pressable accessibilityRole="button" onPress={()=>setSelected([])} style={{padding:12}}><Text style={{color:colors.ink}}>Clear selection</Text></Pressable></View>}
 {!!notice&&<Pressable accessibilityRole="button" accessibilityLabel="Dismiss reading notice" onPress={()=>setNotice('')}><Text style={{color:colors.muted,fontSize:12}}>{notice} ×</Text></Pressable>}
 </View>
 <View style={{flex:1,flexDirection:'row',minHeight:0}}>
 {width<760&&libraryDrawer&&<Pressable accessibilityLabel="Close library" accessibilityRole="button" onPress={()=>setLibraryDrawer(false)} style={{position:'absolute',inset:0,backgroundColor:'#0005',zIndex:9}}/>}
 <View testID="learning-library" style={{display:sidebar||(width<760&&libraryDrawer)?'flex':'none',...(width<760?{position:'absolute' as const,left:0,top:0,bottom:0,zIndex:10,width:Math.min(340,width-24)}:{width:280}),padding:16,borderRightWidth:1,borderColor:colors.line,backgroundColor:'#F0F1E9',gap:14}}><Text style={{fontSize:17,fontWeight:'700',color:colors.ink}}>Approved library</Text>{width<760&&<Button title="Close library" secondary onPress={()=>setLibraryDrawer(false)}/>}<SourceBrowser works={works} selectedId={composer==='NEW'?startWork?.id:current?.workId} onChoose={work=>browse(work)}/></View>
 {composer&&!sheetOnly&&<SourceComposer key={`${composer}:${current?.id??'new'}:${startWork?.id??''}`} visible works={works} sessionId={sessionId} initial={composer==='EDIT'&&current?{...current,reference:headerReference??current.reference}:null} startWork={composer==='NEW'?startWork:null} onClose={closeComposer} onOpen={(value,intent)=>openTab(value,composer==='EDIT'&&!intent?.newTab,!!intent?.background)}/>} <View testID="learning-center" style={{flex:1,minWidth:0,display:composer||sheetOnly?'none':'flex'}}>
 {error&&<View style={{padding:12}}><Notice error>{error}</Notice><Button title="Recheck access" secondary onPress={()=>{setView(null);setReload(n=>n+1);}}/></View>}
 {busy&&<View style={{padding:16}}><Paragraph>Opening source and checking access…</Paragraph></View>}
 {showHistory?<ScrollView contentContainerStyle={{padding:20,gap:12}}><Paragraph>Saved passages are checked against current permissions before opening.</Paragraph>{!history.length&&<Paragraph>No saved passages yet.</Paragraph>}{history.slice(0,60).map(saved=><Button key={saved.id} title={`Reopen ${saved.canonical_ref}`} secondary disabled={busy} onPress={()=>{void openSaved(saved);}}/>)}</ScrollView>:<ScrollView testID="reading-scroll" aria-busy={!positionReady} accessibilityState={{busy:!positionReady}} ref={scroll} scrollEventThrottle={150} onScroll={event=>onScroll(event.nativeEvent)} onScrollEndDrag={()=>remember()} onMomentumScrollEnd={()=>remember()} onLayout={event=>{viewportHeight.current=event.nativeEvent.layout.height;maybeFill();}} onContentSizeChange={(_width,h)=>{contentHeight.current=h;restoreScroll();maybeFill();}} contentContainerStyle={{padding:wide?24:12,gap:12,maxWidth:1200,width:'100%',alignSelf:'center'}}>
 {!current&&!busy&&<View style={{padding:wide?40:16,gap:20,marginTop:wide?48:12}}><Text style={{fontSize:12,letterSpacing:2,fontWeight:'700',color:colors.accent}}>YOUR BEIS MIDRASH</Text><Text style={{fontSize:wide?38:29,lineHeight:wide?46:37,fontWeight:'700',color:colors.ink}}>Begin with a source.{`\n`}Build a conversation.</Text><Paragraph>Open Torah, Mishnah or Talmud. Follow Rashi, Ramban and other approved commentaries in their own tabs, then collect the passages that matter into a source sheet.</Paragraph><Button title="Choose your first source" onPress={()=>browse()}/><View style={{borderTopWidth:1,borderColor:colors.line,paddingTop:18,gap:10}}><Text style={{fontWeight:'600',color:colors.ink}}>Read → Explore → Collect</Text><Paragraph>Your tabs remember your place. Your sheets keep exact references, edition details and your own questions together.</Paragraph></View></View>}
 {!!pages.length&&!!neighbor(pages[0],'PREVIOUS')&&<Button title="Load previous section above" secondary disabled={!!paging} onPress={()=>{void loadAdjacent('PREVIOUS');}}/>}
 {!!hits.length&&<View style={{flexDirection:wide?'row':'column',gap:8,paddingBottom:8,borderBottomWidth:1,borderColor:colors.line}}>{he&&<Text style={{flex:1,fontSize:12,color:colors.muted}}>Hebrew · {he.version_title}</Text>}{en&&<Text style={{flex:1,fontSize:12,color:colors.muted}}>Translation · {en.version_title}</Text>}</View>}
 {references.map(reference=><View key={reference} testID={`reader-row-${reference}`} collapsable={false} ref={node=>{if(node)rowNodes.current.set(reference,node);else rowNodes.current.delete(reference);}} onLayout={event=>rowLayout(reference,event.nativeEvent.layout.y)} style={{padding:wide?22:16,borderRadius:14,backgroundColor:colors.white,borderWidth:1,borderColor:selected.includes(reference)?colors.accent:colors.line,gap:14}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}><Text style={{fontSize:12,fontWeight:'600',color:colors.muted,flex:1}}>{reference}</Text><Pressable accessibilityRole="checkbox" accessibilityLabel={`Select ${reference} for sheet`} aria-checked={selected.includes(reference)} accessibilityState={{checked:selected.includes(reference)}} onPress={()=>setSelected(values=>values.includes(reference)?values.filter(v=>v!==reference):[...values,reference])} style={{padding:10,minHeight:44,borderRadius:8,backgroundColor:selected.includes(reference)?'#E8EEE7':colors.paper}}><Text style={{color:colors.ink,fontSize:13}}>{selected.includes(reference)?'✓ Selected':'+ Select'}</Text></Pressable></View><View style={{flexDirection:wide?'row':'column',direction:'ltr',gap:wide?28:18}}>
 {mode!=='ENGLISH'&&he&&<View testID={`learner-hebrew-${reference}`} style={{flex:wide?1:undefined,minWidth:0}}>{hebrew.get(reference)?.text.trim()?<FormattedPassage text={hebrew.get(reference)!.text} format={hebrew.get(reference)?.format} rtl fontSize={fontSize}/>:<Paragraph>No Hebrew text supplied at this position.</Paragraph>}</View>}
 {mode!=='HEBREW'&&en&&<View testID={`learner-english-${reference}`} style={{flex:wide?1:undefined,minWidth:0}}>{english.get(reference)?.text.trim()?<FormattedPassage text={english.get(reference)!.text} format={english.get(reference)?.format} fontSize={fontSize}/>:<Paragraph>No translation supplied at this position.</Paragraph>}</View>}
 </View>{mode==='HEBREW'&&!he&&<Paragraph>No Hebrew edition is selected. Open Chapter & editions to choose one.</Paragraph>}{mode==='ENGLISH'&&!en&&<Paragraph>No English edition is selected. Open Chapter & editions to choose one.</Paragraph>}
 {current&&<InlineCommentaries tools={<View style={{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'}}><Pressable accessibilityRole="button" accessibilityLabel={`Source details ${reference}`} onPress={()=>{remember();setEvidence({reference,hits:rows.find(r=>r.reference===reference)?.hits??[]});}} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontSize:13,color:colors.accent,fontWeight:'600'}}>Source & evidence</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Add ${reference} to sheet`} onPress={()=>collect([reference])} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:colors.ink,fontWeight:'600',fontSize:13}}>Add to sheet ↗</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Open ${reference} in new tab`} onPress={()=>{if(current)openTab({...current,reference,positionRef:reference},false,true);}} style={{minHeight:44,justifyContent:'center'}}><Text style={{fontSize:12,color:colors.ink,fontWeight:'600'}}>New tab ↗</Text></Pressable></View>} fontSize={fontSize} workId={current.workId} reference={reference} sessionId={sessionId} onTab={value=>openTab(value)} onCollect={(ref,values)=>collect([ref],values)} onEvidence={values=>{remember();setEvidence({reference:values[0].canonical_ref,hits:values});}}/>}</View>)}
 {!!pages.length&&<View style={{padding:16,gap:8,alignItems:'center'}}>{paging&&<Paragraph>Opening approved {paging==='NEXT'?'next':'previous'} section…</Paragraph>}{neighbor(pages.at(-1),'NEXT')?<Button title={`Continue to ${neighbor(pages.at(-1),'NEXT')}`} secondary disabled={!!paging} onPress={()=>{void loadAdjacent('NEXT');}}/>:<Paragraph>End of this work.</Paragraph>}<Text style={{fontSize:12,color:colors.muted}}>Scroll down to continue reading.</Text></View>}
 </ScrollView>}
 </View>
 <SourceSheetPanel visible={sheetOpen} docked={docked&&!sheetPreview} embedded={!docked||sheetPreview} onPreviewChange={previewChanged} accessEpoch={reload} menuRequest={sheetMenuRequest} onCancelCollect={()=>setPending([])} pending={pending} onAdded={()=>{setPending([]);setSelected([]);}} onClose={closeSheets} onOpen={sheetTab}/>
 </View>

 <SourceEvidencePanel fontSize={fontSize} hits={evidence?.hits??[]} reference={evidence?.reference??null} sessionId={sessionId} onClose={()=>setEvidence(null)}/>
 </SafeAreaView>;
}
