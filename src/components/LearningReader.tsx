import { useContentDimensions } from './ContentViewport';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, Text, View, type NativeScrollEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { availableWorks, editions as fetchEditions, readingContents, readingNavigation, retrieveLibrary } from '../services/library';
import { getSourceHistory, reopenSource } from '../services/sources';
import type { SavedSource, SourceHit } from '../domain/sources';
import { readableSections, type ContentSection, type ReadingNavigation } from '../domain/library';
import { hitSegments, parseWorkspace, serializeWorkspace, type ReadingTab, type ReadingWorkspace } from '../domain/reader';
import { adjacentSection, containingSection, MAX_READING_PAGES, MAX_READING_TABS } from '../domain/reading-navigation';
import { SourceComposer, type ReadingWork } from './SourceComposer';
import { SourceEvidencePanel } from './SourceEvidencePanel';
import { InlineCommentaries } from './InlineCommentaries';
import { Button, colors, CompactButton, Notice, Paragraph } from './ui';
import { messageOf } from '../services/auth/controller';
import { FormattedPassage } from './FormattedPassage';
import { SourceBrowser } from './SourceBrowser';
import { SourceSheetPanel } from './SourceSheetPanel';
import { StructuredSectionPicker } from './StructuredSectionPicker';
import { supportsReadingNavigation } from '../domain/structured-navigation';
import { BilingualLayout } from './BilingualLayout';
import { CheckOption } from './learning-ui';
import {defaultReadingAppearance,parseReadingAppearance,hasVowels,hasCantillation,type ReadingAppearance} from '../domain/reading-appearance';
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
 const { width, height } = useContentDimensions();
 const [workspace, setWorkspace] = useState<ReadingWorkspace>({ tabs: [], activeId: null }), [ready, setReady] = useState(false);
 const [works, setWorks] = useState<ReadingWork[]>([]), [history, setHistory] = useState<SavedSource[]>([]), [showHistory, setShowHistory] = useState(false);
 const [sheetPreview, setSheetPreview] = useState(false);
 const [libraryDrawer, setLibraryDrawer] = useState(false), [sheetMenuRequest, setSheetMenuRequest] = useState(0);
 const [libraryOpen, setLibraryOpen] = useState(true), [sheetOpen, setSheetOpen] = useState(false), [pending, setPending] = useState<SheetEntry[]>([]), [selected, setSelected] = useState<string[]>([]);
 const [composer, setComposer] = useState<'NEW' | 'EDIT' | null>(null), [startWork, setStartWork] = useState<ReadingWork | null>(null);
 const [view, setView] = useState<{ tabId: string; pages: Page[] } | null>(null), [contents, setContents] = useState<ContentSection[]>([]);
 const [positionReady, setPositionReady] = useState(false);
 const [busy, setBusy] = useState(false), [paging, setPaging] = useState<'NEXT' | 'PREVIOUS' | null>(null), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState(''), [reload, setReload] = useState(0);
 const [mode, setMode] = useState<'BOTH' | 'HEBREW' | 'ENGLISH'>('BOTH'), [options, setOptions] = useState(false), [navigator, setNavigator] = useState(false), [position, setPosition] = useState('');
 const [appearance,setAppearance]=useState<ReadingAppearance>(defaultReadingAppearance),[appearanceReady,setAppearanceReady]=useState(false);
 const fontSize=appearance.fontSize;
 const [navigationData,setNavigationData]=useState<ReadingNavigation|undefined>(),[navigationLoading,setNavigationLoading]=useState(false),[navigationError,setNavigationError]=useState<string|null>(null);
 useEffect(()=>{let active=true;void AsyncStorage.getItem('reader-appearance:v1:'+actorId).then(raw=>{if(active){setAppearance(parseReadingAppearance(raw));setAppearanceReady(true);}}).catch(()=>{if(active)setAppearanceReady(true);});return()=>{active=false;};},[actorId]);
 useEffect(()=>{if(appearanceReady)void AsyncStorage.setItem('reader-appearance:v1:'+actorId,JSON.stringify(appearance)).catch(()=>{});},[appearance,appearanceReady,actorId]);
 const [evidence, setEvidence] = useState<{ reference: string; hits: SourceHit[] } | null>(null);
 const quickRequest=useRef(0), workspaceRef=useRef(workspace);
 useEffect(()=>{workspaceRef.current=workspace;},[workspace]);
 const request = useRef(0), pageLock = useRef(false), scroll = useRef<ScrollView>(null), tabStrip = useRef<ScrollView>(null), restored = useRef(false), scrollPosition = useRef(0), restoreTarget = useRef(0), focusTarget = useRef<string | null>(null);
 const rowOffsets = useRef(new Map<string, number>()), tabOffsets = useRef(new Map<string, number>()), anchor = useRef<{ reference: string; delta: number } | null>(null);
 const rowNodes = useRef(new Map<string, View>());
 const geometryRef=useRef<string|null>(null);
 const wasPreview = useRef(false);
 const contentHeight = useRef(0), viewportHeight = useRef(0);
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
 const sectionNext = activePage ? adjacentSection(contents, activePage.reference, 1) : undefined, sectionPrevious = activePage ? adjacentSection(contents, activePage.reference, -1) : undefined;
 const navigation = { ...provenance, next_section: sectionNext === undefined ? provenance?.next_section : sectionNext, previous_section: sectionPrevious === undefined ? provenance?.previous_section : sectionPrevious };
 const docked = width >= 1400, sheetOnly = sheetOpen && (!docked || sheetPreview), sidebar = width >= 820 && libraryOpen;
 const wide = width - (sidebar ? 276 : 0) - (docked && sheetOpen && !sheetPreview ? 390 : 0) >= 680;
 const changeTab = useCallback((tab: ReadingTab) => setWorkspace(w => ({ ...w, tabs: w.tabs.map(t => t.id === tab.id ? tab : t) })), []);

 useEffect(() => { let active = true; const clock = request; void AsyncStorage.getItem(storageKey).then(raw => { if (active) { setWorkspace(parseWorkspace(raw)); setReady(true); } }).catch(() => { if (active) { setReady(true); setError('Reading positions could not be restored.'); } }); return () => { active = false; clock.current++; }; }, [storageKey]);
 useEffect(() => { const clock = scrollTimer; return () => { if (clock.current) clearTimeout(clock.current); }; }, []);
 useEffect(() => { if (!ready) return; const handle = setTimeout(() => { void AsyncStorage.setItem(storageKey, serializeWorkspace(workspace)).catch(() => setError('Your reading position could not be saved.')); }, 250); return () => clearTimeout(handle); }, [workspace, ready, storageKey]);
 useFocusEffect(useCallback(() => { setView(null); setEvidence(null); setReload(n => n + 1); return () => { request.current++; setView(null); setEvidence(null); setSheetOpen(false); }; }, []));
 useEffect(() => { const sub = AppState.addEventListener('change', state => { request.current++; setView(null); setEvidence(null); pageLock.current = false; if (state === 'active') setReload(n => n + 1); }); return () => sub.remove(); }, []);
 useEffect(() => { let active = true; void availableWorks().then(values => { if (active) setWorks(values); }).catch(e => { if (active) setError(messageOf(e)); }); void getSourceHistory(sessionId).then(values => { if (active) setHistory(values.filter(s => !s.is_mock)); }).catch(() => {}); return () => { active = false; }; }, [sessionId, reload]);

 /* eslint-disable react-hooks/set-state-in-effect -- Clear externally authorized text when its permission context changes. */
 useEffect(() => {
  const epoch = ++request.current; setPositionReady(false); setView(null); setEvidence(null); setSelected([]); setContents([]); setNavigationData(undefined);setNavigationError(null);setNavigationLoading(false);setError(null); setPaging(null); pageLock.current = false;
  rowOffsets.current.clear(); anchor.current = null; restored.current = false; scrollPosition.current = current?.scrollY ?? 0; restoreTarget.current = current?.scrollY ?? 0; focusTarget.current = current?.scrollY ? null : current?.positionRef ?? current?.reference ?? null; setPosition(current?.positionRef ?? current?.reference ?? '');
  if (!ready || !current) { setBusy(false); return; } setBusy(true); const tab = current;
  async function load() {
   const sections = await readingContents(tab.workId, sessionId); let loaded: Page[];
   if (tab.pages?.length) loaded = await Promise.all(tab.pages.map(async p => checkedPage(await Promise.all(p.hitIds.map(id => reopenSource(sessionId, id))), tab.workId, p.reference)));
   else if (tab.hitIds.length) loaded = [checkedPage(await Promise.all(tab.hitIds.map(id => reopenSource(sessionId, id))), tab.workId, tab.reference)];
   else { const reference = containingSection(sections, tab.reference)?.reference ?? tab.reference; loaded = [checkedPage(await Promise.all([tab.hebrew, tab.english].filter(e => !!e).map(e => retrieveLibrary(tab.workId, sessionId, reference, e!))), tab.workId)]; }
   if (request.current !== epoch) return;
   setContents(sections);
   if(supportsReadingNavigation(tab.title,sections)){setNavigationLoading(true);void readingNavigation(tab.workId,sessionId).then(data=>{if(request.current===epoch)setNavigationData(data);}).catch(e=>{if(request.current===epoch)setNavigationError(messageOf(e));}).finally(()=>{if(request.current===epoch)setNavigationLoading(false);});}
   setView({ tabId: tab.id, pages: loaded }); setBusy(false); changeTab({ ...tab, reference: loaded[0].reference, hitIds: loaded[0].hits.map(h => h.id), pages: pointers(loaded) });
   void getSourceHistory(sessionId).then(values => { if (request.current === epoch) setHistory(values.filter(s => !s.is_mock)); }).catch(() => {});
  }
  void load().catch(e => { if (request.current === epoch) { setView(null); setError(messageOf(e)); setBusy(false); } }); const clock = request; return () => { clock.current++; };
  // Window metadata is output; explicit navigation increments reload.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [current?.id, current?.hebrew?.versionTitle, current?.english?.versionTitle, ready, sessionId, reload, changeTab]);
 /* eslint-enable react-hooks/set-state-in-effect */
 useEffect(() => { if (workspace.activeId) tabStrip.current?.scrollTo({ x: Math.max(0, (tabOffsets.current.get(workspace.activeId) ?? 0) - 12), animated: false }); }, [workspace.activeId, width]);

 const previewChanged = useCallback((value: boolean) => { if (wasPreview.current && !value && sheetOpen) { setPositionReady(false); restoreTarget.current = scrollPosition.current; focusTarget.current = null; restored.current = false; rowOffsets.current.clear(); } wasPreview.current = value; setSheetPreview(value); }, [sheetOpen]);
 function remember(y = scrollPosition.current, reference = position) { if (current) setWorkspace(w => ({ ...w, tabs: w.tabs.map(t => t.id === current.id ? { ...t, scrollY: y, positionRef: reference || t.positionRef } : t) })); }
 function openTab(value: TabInput, replace = false, background = false) {
  if (!replace && workspaceRef.current.tabs.length >= MAX_READING_TABS) { setError('All 10 tabs are in use. Close a tab before opening another.'); return false; }
  remember(); const tab: ReadingTab = { ...value, id: replace && current ? current.id : newReadingId(), hitIds: [], scrollY: 0, pages: undefined, positionRef: value.positionRef ?? value.reference };
  if (!background) { setComposer(null); setShowHistory(false); setView(null); setEvidence(null); setNavigator(false); setOptions(false); setNotice(''); } else setNotice(`${value.reference} opened in a new tab for later.`);
  setError(null); setWorkspace(w => ({ tabs: replace ? w.tabs.map(t => t.id === tab.id ? tab : t) : [...w.tabs, tab], activeId: background && w.activeId ? w.activeId : tab.id })); if (replace) setReload(n => n + 1); return true;
 }
 function selectTab(id: string) { setComposer(null); setSheetOpen(false); setShowHistory(false); setNavigator(false); setOptions(false); if (id === current?.id) { resumeReading(); return; } remember(); setView(null); setEvidence(null); setNotice(''); setWorkspace(w => ({ ...w, activeId: id })); }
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
 async function quickOpenWork(work: ReadingWork) {
  if (workspace.tabs.length >= MAX_READING_TABS) { setError('All 10 tabs are in use. Close a tab before opening another.'); return; }
  const epoch=request.current, quick=++quickRequest.current;
  remember();if(composer)resumeReading();setComposer(null);setNavigator(false);setOptions(false);
  if(!docked||sheetPreview)setSheetOpen(false);
  setLibraryDrawer(false); setError(null);
  try {
   const [allowed, sections] = await Promise.all([fetchEditions(work.id, sessionId), readingContents(work.id, sessionId)]);
   if(request.current!==epoch||quickRequest.current!==quick)return;
   const firstRef = readableSections(sections)[0]?.reference;
   const heEd = allowed.find(e => e.languageFamilyName === 'hebrew' && e.preferred) ?? allowed.find(e => e.languageFamilyName === 'hebrew') ?? null;
   const enEd = allowed.find(e => e.languageFamilyName === 'english' && e.preferred) ?? allowed.find(e => e.languageFamilyName === 'english') ?? allowed.find(e => e.languageFamilyName !== 'hebrew') ?? null;
   if (!firstRef || (!heEd && !enEd)) { browse(work); return; }
   openTab({ workId: work.id, title: work.title, reference: firstRef, hebrew: heEd, english: enEd });
  } catch (e) {
   if(request.current===epoch&&quickRequest.current===quick)setError(messageOf(e));
  }
 }
 function openHits(reference: string, values: SourceHit[]) {
  const first = values[0]; if (!first?.library_work_id) return;
  const edition = (hit: SourceHit | undefined) => hit ? { versionTitle: hit.version_title, language: hit.language, languageFamilyName: hit.language === 'he' ? 'hebrew' : 'english', license: String(hit.provenance_metadata.license ?? 'Unspecified'), versionSource: String(hit.provenance_metadata.version_source ?? '') } : null;
  if (openTab({ workId: first.library_work_id, title: first.title, reference, hebrew: edition(values.find(h => h.language === 'he')), english: edition(values.find(h => h.language !== 'he')) })) setSheetOpen(false);
 }
 const sheetTab = openHits;
 function resumeReading() { setPositionReady(false); restoreTarget.current = scrollPosition.current; focusTarget.current = null; restored.current = false; rowOffsets.current.clear(); }
 function closeComposer() { resumeReading(); setComposer(null); }
 function closeSheets() { if (!docked || sheetPreview) resumeReading(); setSheetOpen(false); setPending([]); }

 function browse(work?: ReadingWork) {
  quickRequest.current++;
  remember();
  setStartWork(work ?? null);
  setComposer('NEW');
  if (!docked || sheetPreview) setSheetOpen(false);
  setLibraryDrawer(false);
  setNavigator(false);
  setOptions(false);
 }
 function collect(refs: string[], values?: SourceHit[]) {
  try { setPending(values ? passageEntries(refs, values) : refs.flatMap(ref => { const row = rows.find(r => r.reference === ref); return row ? passageEntries([ref], row.hits) : []; })); setSheetOpen(true); setComposer(null); remember(); } catch (e) { setError(messageOf(e)); }
 }
 function neighbor(page: Page | undefined, direction: 'NEXT' | 'PREVIOUS') { if (!page) return null; const known = adjacentSection(contents, page.reference, direction === 'NEXT' ? 1 : -1); return known === undefined ? page.hits[0]?.provenance_metadata[direction === 'NEXT' ? 'next_section' : 'previous_section'] : known; }
 async function loadAdjacent(direction: 'NEXT' | 'PREVIOUS', focus = false) {
  if (!current || !pages.length || busy || pageLock.current || anchor.current) return;
  const edge = direction === 'NEXT' ? pages[pages.length - 1] : pages[0], reference = neighbor(edge, direction);
  if (typeof reference !== 'string' || pages.some(p => p.reference === reference)) return;
  const removed = pages.length >= MAX_READING_PAGES ? (direction === 'NEXT' ? pages[0] : pages.at(-1)!) : null;
  if (removed && pageRows(removed).some(r => selected.includes(r.reference))) { setNotice('Add selected passages to a sheet or clear the selection before continuing further.'); return; }
  pageLock.current = true; setPaging(direction); setError(null); const epoch = request.current; let installed = false;
  try {
   const next = checkedPage(await Promise.all([current.hebrew, current.english].filter(e => !!e).map(e => retrieveLibrary(current.workId, sessionId, reference, e!))), current.workId);
   if (request.current !== epoch) return; if (pages.some(p => p.reference === next.reference)) return;
   const nextPages = direction === 'NEXT' ? [...pages, next].slice(-MAX_READING_PAGES) : [next, ...pages].slice(0, MAX_READING_PAGES);
   if (direction === 'PREVIOUS' || removed) { const retained = rows.filter(r => !removed || !pageRows(removed).some(old => old.reference === r.reference)); const ref = retained.some(r => r.reference === position) ? position : retained[0]?.reference; const y = ref ? rowOffsets.current.get(ref) : undefined; if (ref && y !== undefined) anchor.current = { reference: ref, delta: scrollPosition.current - y }; }
   if (removed) for (const row of pageRows(removed)) rowOffsets.current.delete(row.reference);
   installed = true; setView({ tabId: current.id, pages: nextPages }); changeTab({ ...current, reference: nextPages[0].reference, hitIds: nextPages[0].hits.map(h => h.id), pages: pointers(nextPages), scrollY: scrollPosition.current, positionRef: position });
   if (focus) { focusTarget.current = (direction === 'NEXT' ? pageRows(next)[0] : pageRows(next).at(-1))?.reference ?? next.reference; restored.current = false; anchor.current = null; }
  } catch (e) { if (request.current === epoch) { setView(null); setEvidence(null); setError(messageOf(e)); } } finally { if (request.current === epoch) { if (!installed) pageLock.current = false; setPaging(null); } }
 }
 function maybeFill() { if (!composer && !sheetOnly && !busy && restored.current && pages.length > 0 && pages.length < MAX_READING_PAGES && contentHeight.current > 0 && viewportHeight.current > 0 && contentHeight.current < viewportHeight.current + 60) void loadAdjacent('NEXT'); }
 function restoreScroll() {
  if (composer || sheetOnly || anchor.current) return;
  if (restored.current || !pages.length) return;
  if (focusTarget.current && references.includes(focusTarget.current)) { const y = rowOffsets.current.get(focusTarget.current); if (y === undefined) return; restoreTarget.current = Math.max(0, y - 8); }
  if (!focusTarget.current && references.length && !rowOffsets.current.has(references[references.length - 1])) return;
  restored.current = true; setPositionReady(true); scrollPosition.current = restoreTarget.current; scroll.current?.scrollTo({ y: restoreTarget.current, animated: false }); maybeFill();
 }
 function rowLayout(reference: string, y: number) {
  if (composer || sheetOnly) return;
  rowOffsets.current.set(reference, y);
  if (anchor.current?.reference === reference) { const target = Math.max(0, y + anchor.current.delta); anchor.current = null; scrollPosition.current = target; scroll.current?.scrollTo({ y: target, animated: false }); remember(target, reference); }
  restoreScroll();
 }
 function jump(reference: string) { const y = rowOffsets.current.get(reference); if (y === undefined) { navigate(reference); return; } setNavigator(false); setPosition(reference); scrollPosition.current = Math.max(0, y - 8); scroll.current?.scrollTo({ y: scrollPosition.current, animated: true }); remember(scrollPosition.current, reference); }
 function onScroll(event: NativeScrollEvent) {
  if (composer || sheetOnly || !pages.length || !positionReady) return;
  const old = scrollPosition.current, y = Math.max(0, event.contentOffset.y); scrollPosition.current = y; let ref = position, best = -1;
  for (const [reference, top] of rowOffsets.current) if (top <= y + 70 && top >= best) { ref = reference; best = top; }
  if (ref !== position) setPosition(ref); if (scrollTimer.current) clearTimeout(scrollTimer.current); if (pages.length) scrollTimer.current = setTimeout(() => remember(y, ref), 200);
  if (!restored.current || anchor.current || composer || sheetOnly || showHistory) return;
  if (y > 30 && event.contentSize.height - y - event.layoutMeasurement.height < 450) void loadAdjacent('NEXT'); else if (old > 90 && y < 90 && y < old) void loadAdjacent('PREVIOUS');
 }
 function step(direction: -1 | 1) { const index = Math.max(0, references.indexOf(position)), next = references[index + direction]; if (next) jump(next); else void loadAdjacent(direction === 1 ? 'NEXT' : 'PREVIOUS', true); }

 // Web resize observation does not report position-only changes after a
 // prepend. Measure retained rows relative to the content after each commit.
 useLayoutEffect(() => {
  if (composer || sheetOnly || !pages.length) return;
  const geometry=JSON.stringify([current?.id,width,sheetOpen,sheetPreview,fontSize,appearance.layout,appearance.vowels,appearance.cantillation,appearance.aliyot,appearance.aliyot&&!!navigationData]);
  if(geometryRef.current!==null&&geometryRef.current!==geometry&&restored.current){
   focusTarget.current=position||current?.positionRef||current?.reference||null;restoreTarget.current=scrollPosition.current;restored.current=false;rowOffsets.current.clear();
   setPositionReady(false);
  }
  geometryRef.current=geometry;
  let active = true; const epoch = request.current; const handle = scroll.current as (ScrollView & { getInnerViewRef?: () => View | null }) | null; const inner = handle?.getInnerViewRef?.() ?? handle?.getInnerViewNode();
  if (inner) for (const [reference, node] of rowNodes.current) node.measureLayout(inner, (_x, y) => { if (active && request.current === epoch) rowLayout(reference, y); }, () => {});
  return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [view, composer, sheetOnly, width, sheetOpen, sheetPreview, fontSize,appearance.layout,appearance.vowels,appearance.cantillation,appearance.aliyot,navigationData]);
 // eslint-disable-next-line react-hooks/exhaustive-deps -- Fill the measured viewport after an authorized page commits.
 useEffect(() => { pageLock.current = false; maybeFill(); }, [view]);

 function changeAppearance(next:Partial<ReadingAppearance>){
  if(pages.length){focusTarget.current=position||current?.positionRef||current?.reference||null;restoreTarget.current=scrollPosition.current;restored.current=false;rowOffsets.current.clear();setPositionReady(false);}
  setAppearance(value=>({...value,...next}));
 }
 function setFontSize(update:(n:number)=>number){changeAppearance({fontSize:Math.max(15,Math.min(33,update(fontSize)))});}
 const vowelAvailable=[...hebrew.values()].some(segment=>hasVowels(segment.text));
 const cantillationAvailable=[...hebrew.values()].some(segment=>hasCantillation(segment.text));
 const aliyahStarts=new Map(navigationData?.portions.flatMap(portion=>portion.aliyot.map(aliyah=>[aliyah.startRef,{portion,aliyah}] as const))??[]);
 const headerReference = position || current?.positionRef || current?.reference;
 const currentWork = works.find(w => w.id === current?.workId);
 const activePassages = pageItems.find(p => p.page === activePage)?.rows.map(r => r.reference) ?? [];

 const readerControls = current ? (
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minWidth: 0, maxWidth: 460 }}>
       <CompactButton
        title="‹"
        accessibilityLabel="Previous passage"
        disabled={!!composer || sheetOnly || busy || !positionReady || !rows.length}
        onPress={() => step(-1)}
        style={{ paddingHorizontal: 10 }}
       />
       <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose chapter or verse"
        disabled={!!composer || sheetOnly}
        accessibilityState={{ disabled: !!composer || sheetOnly, expanded: navigator }}
        aria-expanded={navigator}
        onPress={() => { setOptions(false); setNavigator(value => !value); }}
        style={({ pressed }) => ({
         flex: 1,
         minWidth: 0,
         height: 34,
         paddingHorizontal: 12,
         borderRadius: 8,
         borderWidth: 1,
         borderColor: navigator ? colors.ink : colors.lineStrong,
         backgroundColor: navigator ? colors.tintStrong : pressed ? colors.tint : colors.paper,
         flexDirection: 'row',
         alignItems: 'center',
         justifyContent: 'center',
         gap: 6,
        })}
       >
        <Text numberOfLines={1} style={{ color: colors.ink, fontWeight: '700', fontSize: 13.5 }}>
         {width < 700 && headerReference?.startsWith(current.title + ' ') ? headerReference.slice(current.title.length + 1) : headerReference}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 11 }}>{navigator ? '▴' : '▾'}</Text>
       </Pressable>
       <CompactButton
        title="›"
        accessibilityLabel="Next passage"
        disabled={!!composer || sheetOnly || busy || !positionReady || !rows.length}
        onPress={() => step(1)}
        style={{ paddingHorizontal: 10 }}
       />
      </View>
     ) : (
      <View style={{ flex: 1 }} />
     );

 return (
  <SafeAreaView testID="learning-workspace" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden', minHeight: 0, backgroundColor: colors.paper }} edges={['left', 'right', 'bottom']}>
   {/* ==================== COMPACT 2-ROW WORKSPACE HEADER ==================== */}
   <View testID="learning-header" style={{ backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line }}>
    {/* ROW 1: Browser-Style Multi-Tab Bar */}
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.sidebar, borderBottomWidth: 1, borderColor: colors.line, paddingHorizontal: width >= 700 ? 12 : 8, paddingTop: 6, paddingBottom: 6, gap: 6 }}>
     <ScrollView testID="learning-tabs" ref={tabStrip} style={{ flex: 1 }} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
      {workspace.tabs.map(tab => {
       const active = tab.id === current?.id;
       const refText = tab.id === current?.id ? headerReference : tab.positionRef ?? tab.reference;
       const shortRef = refText?.startsWith(tab.title + ' ') ? refText.slice(tab.title.length + 1) : refText;
       return (
        <View
         key={tab.id}
         onLayout={event => {
          tabOffsets.current.set(tab.id, event.nativeEvent.layout.x);
          if (tab.id === current?.id) tabStrip.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - 12), animated: false });
         }}
         style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: 36,
          backgroundColor: active ? colors.white : 'transparent',
          borderRadius: 8,
          borderWidth: 1,
          borderColor: active ? colors.lineStrong : 'transparent',
          paddingLeft: 10,
          paddingRight: 4,
          maxWidth: 210,
         }}
        >
         <Pressable
          accessibilityRole="tab"
          accessibilityLabel={`Read tab ${tab.title}`}
          aria-selected={active}
          accessibilityState={{ selected: active }}
          onPress={() => selectTab(tab.id)}
          style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingVertical: 6, paddingRight: 6, flexShrink: 1 }}
         >
          <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: active ? '700' : '600', color: active ? colors.ink : colors.muted, maxWidth: 115 }}>
           {tab.title}
          </Text>
          {!!shortRef && (
           <Text numberOfLines={1} style={{ fontSize: 11.5, color: active ? colors.accent : colors.subtle, fontWeight: '600' }}>
            {shortRef}
           </Text>
          )}
         </Pressable>
         <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Close tab ${tab.title}`}
          onPress={() => closeTab(tab.id)}
          style={({ pressed }) => ({ width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.tint : 'transparent' })}
         >
          <Text style={{ fontSize: 14, color: active ? colors.muted : colors.subtle }}>×</Text>
         </Pressable>
        </View>
       );
      })}
      <Pressable
       accessibilityRole="button"
       accessibilityLabel="Add source"
       aria-disabled={!ready || workspace.tabs.length >= MAX_READING_TABS}
       accessibilityState={{disabled:!ready||workspace.tabs.length>=MAX_READING_TABS}}
       disabled={!ready || workspace.tabs.length >= MAX_READING_TABS}
       onPress={() => browse()}
       style={({ pressed }) => ({
        height: 34,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.lineStrong,
        backgroundColor: pressed ? colors.tint : colors.white,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 4,
        opacity: !ready || workspace.tabs.length >= MAX_READING_TABS ? 0.45 : 1,
       })}
      >
       <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>+</Text>
       {!workspace.tabs.length && <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.ink }}>Open source</Text>}
      </Pressable>
     </ScrollView>
     <Text style={{ fontSize: 11, color: colors.subtle, fontWeight: '600', paddingHorizontal: 4 }}>
      {workspace.tabs.length}/{MAX_READING_TABS}
     </Text>
    </View>

    {/* ROW 2: Sleek Single-Row Reading Toolbar */}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: width >= 700 ? 12 : 8, paddingVertical: 7, gap: 8 }}>
     {/* Left: Always-accessible Library Toggle */}
     <CompactButton
      title={width < 820 ? '☰ Library' : libraryOpen ? '☰ Hide Library' : '☰ Library'}
      accessibilityLabel={width < 820 ? 'Browse library' : libraryOpen ? 'Hide library' : 'Browse library'}
      variant={sidebar || libraryDrawer ? 'tint' : 'outline'}
      onPress={() => (width < 820 ? setLibraryDrawer(x => !x) : setLibraryOpen(x => !x))}
     />

     {width>=620&&readerControls}

     {width<620&&<View style={{flex:1}}/>}
     {/* Right: Language Segmented Toggle + Aa Options + Sheets */}
     <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {width >= 760 && current && (
       <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: colors.line }}>
        {(['HEBREW', 'BOTH', 'ENGLISH'] as const).map(value => {
         const active = mode === value;
         const label = value === 'HEBREW' ? 'עב' : value === 'BOTH' ? 'Bi' : 'En';
         return (
          <Pressable
           key={value}
           accessibilityRole="radio"
           accessibilityLabel={value === 'BOTH' ? 'Both languages' : value === 'HEBREW' ? 'Hebrew only' : 'English only'}
           accessibilityState={{ selected: active }}
           onPress={() => setMode(value)}
           style={{ paddingHorizontal: 9, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.ink : 'transparent' }}
          >
           <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.white : colors.muted }}>{label}</Text>
          </Pressable>
         );
        })}
       </View>
      )}
      {current && (
       <CompactButton
        title="Aa"
        accessibilityLabel="Reading options"
        disabled={!!composer || sheetOnly}
        active={options}
        onPress={() => { setNavigator(false); setOptions(x => !x); }}
       />
      )}
      <CompactButton
       title={selected.length ? `Sheets (${selected.length})` : width < 700 ? 'Sheets' : 'Source Sheets'}
       accessibilityLabel="Source sheets"
       variant={sheetOpen ? 'primary' : 'outline'}
       onPress={() => { remember(); setComposer(null); setNavigator(false); setOptions(false); setSheetOpen(true); setSheetMenuRequest(n => n + 1); }}
      />
     </View>
    </View>

    {width<620&&current&&<View style={{paddingHorizontal:8,paddingBottom:8}}>{readerControls}</View>}

    {/* EXPANDABLE CHAPTER / VERSE GRID POPOVER (Screenshot 2 Style!) */}
    {navigator && !composer && !sheetOnly && (
     <View testID="passage-navigator" style={{ borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.sidebar, paddingHorizontal: wide ? 20 : 12, paddingVertical: 14 }}>
      <ScrollView style={{ maxHeight: Math.min(400, height * 0.48) }} contentContainerStyle={{ gap: 12, maxWidth: 960, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
       <StructuredSectionPicker
        title={current?.title??''}
        navigation={navigationData}
        loading={navigationLoading}
        error={navigationError}
        onRetry={()=>{if(!current)return;const epoch=request.current;setNavigationLoading(true);setNavigationError(null);void readingNavigation(current.workId,sessionId).then(data=>{if(epoch===request.current)setNavigationData(data);}).catch(e=>{if(epoch===request.current)setNavigationError(messageOf(e));}).finally(()=>{if(epoch===request.current)setNavigationLoading(false);});}}
        passages={activePassages}
        contents={contents}
        selected={headerReference ?? ''}
        onSelect={jump}
        verseLabels={currentWork?.paths?.some(p => p[0] === 'Tanakh')}
       />
       <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderTopWidth: 1, borderColor: colors.line, paddingTop: 10 }}>
        <CompactButton title="‹ Previous chapter" disabled={!navigation.previous_section} onPress={() => navigate(navigation.previous_section)} />
        <CompactButton title="Next chapter ›" disabled={!navigation.next_section} onPress={() => navigate(navigation.next_section)} />
        <CompactButton title="Change editions" variant="tint" onPress={() => { remember(); setNavigator(false); setComposer('EDIT'); }} />
        <CompactButton title="Open in new tab" disabled={workspace.tabs.length >= MAX_READING_TABS} onPress={() => { if (current && headerReference) openTab({ ...current, reference: headerReference, positionRef: headerReference }, false, true); }} />
       </View>
      </ScrollView>
     </View>
    )}

    {/* EXPANDABLE READING OPTIONS BAR (Aa) */}
    {options && !composer && !sheetOnly && (
     <ScrollView testID="reading-options" style={{maxHeight:Math.min(330,height*.45),borderTopWidth:1,borderColor:colors.line,backgroundColor:colors.sidebar}} contentContainerStyle={{paddingHorizontal:wide?20:12,paddingVertical:10,gap:10}}>
      <Text style={{fontWeight:'700',color:colors.ink}}>Text layout</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{([{layout:'HEBREW_RIGHT',label:'Hebrew right · English left'},{layout:'HEBREW_LEFT',label:'Hebrew left · English right'},{layout:'STACKED',label:'Hebrew above · English below'}] as const).map(choice=><CompactButton key={choice.layout} title={choice.label} active={appearance.layout===choice.layout} onPress={()=>changeAppearance({layout:choice.layout})}/>)}</View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}}>
      {width < 760 && (['BOTH', 'HEBREW', 'ENGLISH'] as const).map(value => (
       <CompactButton
        key={value}
        title={value === 'BOTH' ? 'Both' : value === 'HEBREW' ? 'Hebrew' : 'English'}
        active={mode === value}
        onPress={() => setMode(value)}
       />
      ))}
      <CompactButton title="A−" accessibilityLabel="Smaller text" disabled={fontSize <= 15} onPress={() => setFontSize(n => n - 2)} />
      <Text style={{ fontSize: 12, color: colors.muted, fontWeight: '600' }}>{fontSize}px</Text>
      <CompactButton title="A+" accessibilityLabel="Larger text" disabled={fontSize >= 33} onPress={() => setFontSize(n => n + 2)} />
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
       <CheckOption label="Vowels" checked={appearance.vowels} disabled={!vowelAvailable} onChange={()=>changeAppearance({vowels:!appearance.vowels})}/>
       <CheckOption label="Cantillation" checked={appearance.cantillation} disabled={!cantillationAvailable} onChange={()=>changeAppearance({cantillation:!appearance.cantillation})}/>
       {!!navigationData?.portions.length&&<CheckOption label="Show aliyah boundaries" checked={appearance.aliyot} onChange={()=>changeAppearance({aliyot:!appearance.aliyot})}/>}
      </View>
      <Text style={{fontSize:12,color:colors.muted}}>Marking controls hide or show what this Hebrew edition contains. They do not add missing vowels or cantillation.</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
      <CompactButton title="Editions & Chapters" variant="tint" onPress={() => { remember(); setOptions(false); setComposer('EDIT'); }} />
      <CompactButton title={showHistory ? 'Back to reading' : 'Saved passages'} onPress={() => { remember(); setShowHistory(x => !x); }} />
      <CompactButton title="Select all" disabled={!hits.length} onPress={() => { setSelected(rows.filter(r => r.he?.text.trim() || r.en?.text.trim()).map(r => r.reference)); setOptions(false); }} />
      <CompactButton title="Recheck library" onPress={() => { remember(); setView(null); setReload(n => n + 1); setOptions(false); }} />
      </View>
     </ScrollView>
    )}

    {/* SELECTION ACTION BAR */}
    {!!selected.length && !composer && (
     <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.accentSoft, borderTopWidth: 1, borderColor: colors.accentBorder }}>
      <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 13 }}>{selected.length} passage{selected.length === 1 ? '' : 's'} selected</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
       <CompactButton title="Add selected to sheet" variant="primary" disabled={!hits.length} onPress={() => collect(references.filter(r => selected.includes(r)))} />
       <CompactButton title="Clear" variant="ghost" onPress={() => setSelected([])} />
      </View>
     </View>
    )}

    {!!notice && (
     <Pressable accessibilityRole="button" accessibilityLabel="Dismiss reading notice" onPress={() => setNotice('')} style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: colors.tint, borderTopWidth: 1, borderColor: colors.line }}>
      <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '500' }}>{notice}  ×</Text>
     </Pressable>
    )}
   </View>

   {/* ==================== MAIN 3-ZONE BODY (LEFT LIBRARY | CENTER READER | RIGHT SHEET) ==================== */}
   <View style={{ flex: 1, flexDirection: 'row', minHeight: 0 }}>
    {width < 820 && libraryDrawer && (
     <Pressable accessibilityLabel="Close library" accessibilityRole="button" onPress={() => setLibraryDrawer(false)} style={{ position: 'absolute', inset: 0, backgroundColor: '#0F172A66', zIndex: 9 }} />
    )}

    {/* ALWAYS-ACCESSIBLE LEFT APPROVED LIBRARY SIDEBAR */}
    <View
     testID="learning-library"
     style={{
      display: sidebar || (width < 820 && libraryDrawer) ? 'flex' : 'none',
      ...(width < 820 ? { position: 'absolute' as const, left: 0, top: 0, bottom: 0, zIndex: 10, width: Math.min(310, width - 28) } : { width: 276 }),
      padding: 12,
      borderRightWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.sidebar,
      gap: 10,
     }}
    >
     <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase' }}>
       Approved Library
      </Text>
      {width < 820 && <CompactButton title="×" accessibilityLabel="Close library" variant="ghost" onPress={() => setLibraryDrawer(false)} />}
     </View>
     <SourceBrowser
      works={works}
      selectedId={composer === 'NEW' ? startWork?.id : current?.workId}
      currentWorkTitle={currentWork?.title}
      onChoose={work => browse(work)}
      onQuickOpen={work => { void quickOpenWork(work); }}
      onBrowseAll={() => browse()}
     />
    </View>

    {/* QUICK BOOK & CHAPTER/VERSE PICKER OVERLAY */}
    {composer && !sheetOnly && (
     <SourceComposer
      key={`${composer}:${current?.id ?? 'new'}:${startWork?.id ?? ''}`}
      visible
      works={works}
      sessionId={sessionId}
      initial={composer === 'EDIT' && current ? { ...current, reference: headerReference ?? current.reference } : null}
      startWork={composer === 'NEW' ? startWork : null}
      passages={composer === 'EDIT' ? activePassages : []}
      onClose={closeComposer}
      onOpen={(value, intent) => openTab(value, composer === 'EDIT' && !intent?.newTab, !!intent?.background)}
     />
    )}

    {/* CENTER READING CANVAS */}
    <View testID="learning-center" style={{ flex: 1, minWidth: 0, display: composer || sheetOnly ? 'none' : 'flex' }}>
     {error && (
      <View style={{ padding: 14, backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, gap: 8 }}>
       <Notice error>{error}</Notice>
       <View style={{ flexDirection: 'row' }}>
        <CompactButton title="Recheck access" onPress={() => { setView(null); setReload(n => n + 1); }} />
       </View>
      </View>
     )}
     {busy && (
      <View style={{ padding: 20, alignItems: 'center' }}>
       <Paragraph>Opening approved source and checking permissions…</Paragraph>
      </View>
     )}

     {showHistory ? (
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
       <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 18, fontWeight: '700', color: colors.ink }}>Saved Passages</Text>
        <CompactButton title="Back to reading" onPress={() => setShowHistory(false)} />
       </View>
       <Paragraph>Saved passages are re-checked against current library approvals before opening.</Paragraph>
       {!history.length && <Paragraph>No saved passages yet.</Paragraph>}
       {history.slice(0, 60).map(saved => (
        <CompactButton key={saved.id} title={`Reopen ${saved.canonical_ref}`} disabled={busy} onPress={() => { void openSaved(saved); }} style={{ justifyContent: 'flex-start', paddingHorizontal: 14, minHeight: 40 }} />
       ))}
      </ScrollView>
     ) : (
      <ScrollView
       testID="reading-scroll"
       aria-busy={!positionReady}
       accessibilityState={{ busy: !positionReady }}
       ref={scroll}
       scrollEventThrottle={150}
       onScroll={event => onScroll(event.nativeEvent)}
       onScrollEndDrag={() => remember()}
       onMomentumScrollEnd={() => remember()}
       onLayout={event => { viewportHeight.current = event.nativeEvent.layout.height; maybeFill(); }}
       onContentSizeChange={(_width, h) => { contentHeight.current = h; restoreScroll(); maybeFill(); }}
       contentContainerStyle={{ padding: wide ? 22 : 12, gap: 10, maxWidth: 1120, width: '100%', alignSelf: 'center', paddingBottom: 48 }}
      >
       {/* Clean Empty State */}
       {!current && !busy && (
        <View style={{ backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: wide ? 36 : 20, gap: 16, marginTop: wide ? 36 : 12, maxWidth: 680, alignSelf: 'center', width: '100%' }}>
         <Text style={{ fontSize: 11.5, letterSpacing: 1.8, fontWeight: '700', color: colors.accent }}>BEIS MIDRASH · APPROVED SOURCES</Text>
         <Text style={{ fontSize: wide ? 32 : 25, lineHeight: wide ? 40 : 32, fontWeight: '700', color: colors.ink }}>
          Choose a primary source to begin learning.
         </Text>
         <Paragraph>
          Pick any approved Torah, Mishnah, Talmud, or commentary from the left menu—or browse the full book & chapter grid. Open multiple sources side by side in tabs and collect key passages into a source sheet.
         </Paragraph>
         <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
          <Button title="Browse approved books" onPress={() => browse()} />
         </View>
        </View>
       )}

       {!!pages.length && !!neighbor(pages[0], 'PREVIOUS') && (
        <View style={{ alignItems: 'center', paddingBottom: 4 }}>
         <CompactButton title="↑ Load previous section" disabled={!!paging} onPress={() => { void loadAdjacent('PREVIOUS'); }} />
        </View>
       )}

       {/* Subtle Edition Attribution Strip */}
       {!!hits.length && (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 6, paddingHorizontal: 6, paddingBottom: 4 }}>
         {he && mode !== 'ENGLISH' && <Text style={{ flex: 1, fontSize: 11.5, color: colors.muted, fontWeight: '500' }}>Hebrew · {he.version_title}</Text>}
         {en && mode !== 'HEBREW' && <Text style={{ flex: 1, fontSize: 11.5, color: colors.muted, fontWeight: '500' }}>English · {en.version_title}</Text>}
        </View>
       )}

       {/* Passage / Verse Cards */}
       {references.map(reference => {
        const isSelected = selected.includes(reference);
        return (
         <View
          key={reference}
          testID={`reader-row-${reference}`}
          collapsable={false}
          ref={node => { if (node) rowNodes.current.set(reference, node); else rowNodes.current.delete(reference); }}
          onLayout={event => rowLayout(reference, event.nativeEvent.layout.y)}
          style={{
           padding: wide ? 20 : 14,
           borderRadius: 12,
           backgroundColor: colors.white,
           borderWidth: 1,
           borderColor: isSelected ? colors.accent : colors.line,
           gap: 12,
          }}
         >
          {appearance.aliyot&&aliyahStarts.has(reference)&&<View testID={`aliyah-${reference}`} style={{padding:10,borderRadius:8,backgroundColor:colors.accentSoft,borderWidth:1,borderColor:colors.accentBorder}}><Text style={{color:colors.ink,fontWeight:'700'}}>{aliyahStarts.get(reference)!.portion.title} · Aliyah {aliyahStarts.get(reference)!.aliyah.number}{aliyahStarts.get(reference)!.portion.heTitle?' · '+aliyahStarts.get(reference)!.portion.heTitle:''}</Text></View>}
          {/* Compact Verse Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
           <View style={{ backgroundColor: colors.paper, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: colors.line }}>
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.muted }}>{reference}</Text>
           </View>
           <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Select ${reference} for sheet`}
            aria-checked={isSelected}
            accessibilityState={{ checked: isSelected }}
            onPress={() => setSelected(values => values.includes(reference) ? values.filter(v => v !== reference) : [...values, reference])}
            style={{
             paddingHorizontal: 10,
             paddingVertical: 5,
             borderRadius: 7,
             borderWidth: 1,
             borderColor: isSelected ? colors.accent : colors.line,
             backgroundColor: isSelected ? colors.accentSoft : colors.white,
            }}
           >
            <Text style={{ color: isSelected ? colors.accent : colors.muted, fontSize: 12, fontWeight: '600' }}>
             {isSelected ? '✓ Selected' : '+ Select'}
            </Text>
           </Pressable>
          </View>

          {/* Layout/marking changes affect display only, never stored source records. */}
          <BilingualLayout layout={appearance.layout}
           hebrew={mode!=='ENGLISH'&&!!he?(            <View testID={`learner-hebrew-${reference}`} style={{ minWidth: 0 }}>
             {hebrew.get(reference)?.text.trim()
              ? <FormattedPassage text={hebrew.get(reference)!.text} format={hebrew.get(reference)?.format} rtl fontSize={fontSize} hebrewDisplay={appearance} />
              : <Paragraph>No Hebrew text supplied at this position.</Paragraph>}
            </View>):undefined}
           english={mode!=='HEBREW'&&!!en?(            <View testID={`learner-english-${reference}`} style={{ minWidth: 0 }}>
             {english.get(reference)?.text.trim()
              ? <FormattedPassage text={english.get(reference)!.text} format={english.get(reference)?.format} fontSize={fontSize} />
              : <Paragraph>No translation supplied at this position.</Paragraph>}
            </View>):undefined}/>

          {mode === 'HEBREW' && !he && <Paragraph>No Hebrew edition is selected. Open Editions & Chapters to choose one.</Paragraph>}
          {mode === 'ENGLISH' && !en && <Paragraph>No English edition is selected. Open Editions & Chapters to choose one.</Paragraph>}

          {/* Streamlined Verse Actions & Inline Commentaries */}
          {current && (
           <View style={{ borderTopWidth: 1, borderColor: colors.paper, paddingTop: 8 }}>
            <InlineCommentaries
             tools={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
               <Pressable accessibilityRole="button" accessibilityLabel={`Source details ${reference}`} onPress={() => { remember(); setEvidence({ reference, hits: rows.find(r => r.reference === reference)?.hits ?? [] }); }} style={{ paddingVertical: 4 }}>
                <Text style={{ fontSize: 12.5, color: colors.muted, fontWeight: '600' }}>Source & evidence</Text>
               </Pressable>
               <Pressable accessibilityRole="button" accessibilityLabel={`Add ${reference} to sheet`} onPress={() => collect([reference])} style={{ paddingVertical: 4 }}>
                <Text style={{ fontSize: 12.5, color: colors.ink, fontWeight: '600' }}>Add to sheet ↗</Text>
               </Pressable>
               <Pressable accessibilityRole="button" accessibilityLabel={`Open ${reference} in new tab`} onPress={() => { if (current) openTab({ ...current, reference, positionRef: reference }, false, true); }} style={{ paddingVertical: 4 }}>
                <Text style={{ fontSize: 12.5, color: colors.ink, fontWeight: '600' }}>New tab ↗</Text>
               </Pressable>
              </View>
             }
             fontSize={fontSize}
             appearance={appearance}
             workId={current.workId}
             reference={reference}
             sessionId={sessionId}
             onTab={value => openTab(value)}
             onCollect={(ref, values) => collect([ref], values)}
             onEvidence={values => { remember(); setEvidence({ reference: values[0].canonical_ref, hits: values }); }}
            />
           </View>
          )}
         </View>
        );
       })}

       {!!pages.length && (
        <View style={{ padding: 16, gap: 8, alignItems: 'center' }}>
         {paging && <Paragraph>Opening approved {paging === 'NEXT' ? 'next' : 'previous'} section…</Paragraph>}
         {neighbor(pages.at(-1), 'NEXT')
          ? <CompactButton title={`Continue to ${neighbor(pages.at(-1), 'NEXT')} ↓`} variant="tint" disabled={!!paging} onPress={() => { void loadAdjacent('NEXT'); }} />
          : <Paragraph>End of this work.</Paragraph>}
        </View>
       )}
      </ScrollView>
     )}
    </View>

    {/* DOCKABLE RIGHT SOURCE SHEET PANEL */}
    <SourceSheetPanel
     visible={sheetOpen}
     docked={docked && !sheetPreview}
     embedded={!docked || sheetPreview}
     onPreviewChange={previewChanged}
     accessEpoch={reload}
     menuRequest={sheetMenuRequest}
     onCancelCollect={() => setPending([])}
     pending={pending}
     onAdded={() => { setPending([]); setSelected([]); }}
     onClose={closeSheets}
     onOpen={sheetTab}
    />
   </View>

   <SourceEvidencePanel fontSize={fontSize} hits={evidence?.hits ?? []} reference={evidence?.reference ?? null} sessionId={sessionId} onClose={() => setEvidence(null)} />
  </SafeAreaView>
 );
}
