import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listSourceSheets, openSourceSheet, saveSourceSheet } from '../services/source-sheets';
import { printSourceSheet } from '../services/source-sheets/print';
import { indexedPassage, indexSheetPassages, moveSheetEntry, sourceSheetHtml, type SheetEntry, type SheetSummary, type SourceSheet } from '../domain/source-sheets';
import { recentSheets } from '../domain/sheet-navigation';
import type { SourceHit } from '../domain/sources';
import { messageOf } from '../services/auth/controller';
import { Button, colors, Field, Notice, Paragraph } from './ui';
import { FormattedPassage } from './FormattedPassage';
import { CheckOption, Choice } from './learning-ui';

type SheetScreen = 'LIST' | 'EDITOR' | 'PREVIEW';
export function SourceSheetPanel({ visible, docked, embedded = false, accessEpoch, menuRequest = 0, pending, onAdded, onCancelCollect, onClose, onOpen, onPreviewChange }: {
 visible: boolean; docked: boolean; embedded?: boolean; accessEpoch: number; menuRequest?: number; pending: SheetEntry[]; onAdded: () => void; onCancelCollect?: () => void; onClose: () => void;
 onOpen?: (reference: string, hits: SourceHit[]) => void; onPreviewChange?: (preview: boolean) => void;
}) {
 const { width } = useWindowDimensions();
 const [list, setList] = useState<SheetSummary[]>([]), [selected, setSelected] = useState<string | null>(null), [sheet, setSheet] = useState<SourceSheet | null>(null);
 const [title, setTitle] = useState(''), [introduction, setIntroduction] = useState(''), [entries, setEntries] = useState<SheetEntry[]>([]), [revision, setRevision] = useState<number | null>(null);
 const [placement,setPlacement]=useState(0);
 const [screen, setScreen] = useState<SheetScreen>('LIST'), [details, setDetails] = useState(false), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState('');
 const [confirm, setConfirm] = useState<(() => void) | null>(null), [language, setLanguage] = useState<'BOTH' | 'HEBREW' | 'ENGLISH'>('BOTH'), [showEditions, setShowEditions] = useState(false), [foreground, setForeground] = useState(0);
 const [collecting, setCollecting] = useState(false), [destination, setDestination] = useState<string | null>(null), [newTitle, setNewTitle] = useState('New source sheet');
 const request = useRef(0), selectedRef = useRef(selected), scroll = useRef<ScrollView>(null), editorY = useRef(0), previewReturnY = useRef(0), restore = useRef<number | null>(null);
 const preview = screen === 'PREVIEW' && !collecting, picker = screen === 'LIST';
 const ordered = useMemo(() => recentSheets(list), [list]);
 const passages = useMemo(() => indexSheetPassages(sheet?.entries.flatMap(e => e.hits) ?? []), [sheet]);
 useEffect(() => { selectedRef.current = selected; }, [selected]);
 useEffect(() => { onPreviewChange?.(visible && preview); }, [preview, visible, onPreviewChange]);
 const clearText = useCallback(() => { request.current++; setSheet(null); }, []);
 useEffect(() => { const subscription = AppState.addEventListener('change', state => { clearText(); if (state === 'active') setForeground(n => n + 1); }); return () => subscription.remove(); }, [clearText]);
 /* eslint-disable react-hooks/set-state-in-effect -- Synchronize visible permissions and explicit external navigation requests. */
 useEffect(() => {
  let active = true; const epoch = ++request.current; setSheet(null); setBusy(false);
  if (!visible) { setScreen(selectedRef.current ? 'EDITOR' : 'LIST'); setCollecting(false); }
  else {
   restore.current = editorY.current;
   void listSourceSheets().then(values => { if (active) setList(recentSheets(values)); }).catch(e => { if (active) setError(messageOf(e)); });
   if (selectedRef.current) void openSourceSheet(selectedRef.current).then(value => { if (active && request.current === epoch) setSheet(value); }).catch(e => { if (active && request.current === epoch) setError(messageOf(e)); });
  }
  const clock = request; return () => { active = false; clock.current++; };
 }, [visible, accessEpoch, foreground]);
 useEffect(() => {
  if (visible && menuRequest) { setScreen('LIST'); restore.current = 0; }
 }, [menuRequest, visible]);
 useEffect(() => {
  if (!visible || !pending.length) return;
  let active = true; setCollecting(true); setDestination(null); setError(null); setNotice('');
  void listSourceSheets().then(values => { if (active) { const sorted = recentSheets(values); setList(sorted); setDestination(sorted[0]?.id ?? 'NEW'); } }).catch(e => { if (active) setError(messageOf(e)); });
  return () => { active = false; };
 }, [pending, visible]);
 /* eslint-enable react-hooks/set-state-in-effect */
 useLayoutEffect(() => {
  if (!visible) return;
  let second = 0; const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => { if (restore.current !== null) { scroll.current?.scrollTo({ y: restore.current, animated: false }); restore.current = null; } }); });
  return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
 }, [screen, collecting, selected, visible, docked, placement]);
 function leave(action: () => void) { if (dirty) setConfirm(() => action); else action(); }
 function backToEditor() { restore.current = preview ? previewReturnY.current : editorY.current; setScreen('EDITOR'); }
 function close() { if (collecting) { setCollecting(false); onCancelCollect?.(); restore.current = editorY.current; } else if (preview) backToEditor(); else leave(onClose); }
 function adopt(value: SourceSheet) { setSelected(value.id); setSheet(value); setTitle(value.title); setIntroduction(value.introduction); setEntries(value.entries); setRevision(value.revision); setDirty(false); setScreen('EDITOR'); setDetails(false); editorY.current = 0; restore.current = 0; setPlacement(n=>n+1); }
 async function choose(id: string) {
  const epoch = ++request.current; setBusy(true); setSheet(null); setError(null); setNotice('');
  try { const value = await openSourceSheet(id); if (request.current !== epoch) return; if (selected === id && dirty) { setSheet(value); backToEditor(); } else adopt(value); }
  catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 function create() { request.current++; setSelected(null); setSheet(null); setTitle('New source sheet'); setIntroduction(''); setEntries([]); setRevision(null); setDirty(true); setScreen('EDITOR'); setDetails(true); setError(null); setNotice(''); editorY.current = 0; restore.current = 0; }
 async function save() {
  const epoch = ++request.current; setBusy(true); setError(null); setNotice('');
  try {
   const saved = await saveSourceSheet(selected, revision, title, introduction, entries);
   if (request.current !== epoch) return;
   setSelected(saved.id); setRevision(saved.revision); setDirty(false);
   const fresh = await openSourceSheet(saved.id); if (request.current !== epoch) return;
   setSheet(fresh); setEntries(fresh.entries); setDetails(false); setNotice('Sheet saved.'); setList(recentSheets(await listSourceSheets()));
  } catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 async function addToDestination() {
  if (!destination || !pending.length) return;
  const epoch = ++request.current; setBusy(true); setError(null); setNotice('');
  try {
   const same = destination === selected, creating = destination === 'NEW';
   const target = creating ? null : await openSourceSheet(destination);
   if (request.current !== epoch) return;
   const base = same ? entries : target?.entries ?? [], existing = new Set(base.map(e => `${e.reference}:${e.hit_ids.join(',')}`));
   const additions = pending.filter(e => !existing.has(`${e.reference}:${e.hit_ids.join(',')}`));
   if (base.length + additions.length > 150) throw new Error('This sheet would exceed 150 sources. Choose another sheet or create a new one.');
   const saved = await saveSourceSheet(creating ? null : destination, same ? revision : target?.revision ?? null, same ? title : target?.title ?? newTitle, same ? introduction : target?.introduction ?? '', [...base, ...additions]);
   if (request.current !== epoch) return;
   const keepDraft = dirty && !same;
   if (!keepDraft) { setSelected(saved.id); setRevision(saved.revision); setTitle(same ? title : target?.title ?? newTitle); setIntroduction(same ? introduction : target?.introduction ?? ''); setEntries([...base,...additions]); setSheet(null); setDirty(false); setScreen('EDITOR'); }
   onAdded(); setCollecting(false);
   const fresh = await openSourceSheet(saved.id); if (request.current !== epoch) return;
   if (keepDraft) { setScreen(selected ? 'EDITOR' : 'LIST'); restore.current = editorY.current; setNotice(`Added to ${fresh.title}. Your unsaved draft is kept.`); }
   else { adopt(fresh); setNotice(`Passages added to ${fresh.title}.`); }
   setList(recentSheets(await listSourceSheets()));
  } catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 async function openPreview() {
  if (!selected) return;
  previewReturnY.current = editorY.current;
  const epoch = ++request.current; setBusy(true); setError(null); setSheet(null);
  try {
   const fresh = await openSourceSheet(selected); if (request.current !== epoch) return;
   if (fresh.revision !== revision) throw new Error('The sheet changed elsewhere. Reload before previewing. Your draft is kept.');
   if (entries.some(e => !fresh.entries.some(s => s.id === e.id && s.reference === e.reference && s.hit_ids.join(',') === e.hit_ids.join(',')))) throw new Error('Save new source entries before previewing.');
   setSheet(fresh); restore.current = 0; setScreen('PREVIEW'); setNotice('');
  } catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 async function print() {
  if (!selected) return;
  const epoch = ++request.current; setBusy(true); setError(null); setSheet(null);
  try { const fresh = await openSourceSheet(selected); if (request.current !== epoch) return; if (fresh.revision !== revision) throw new Error('The sheet changed elsewhere. Reload before printing.'); setSheet(fresh); await printSourceSheet(sourceSheetHtml(fresh, language, { showEditions })); }
  catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 function updateNote(id: string, note: string) { setDirty(true); setEntries(values => values.map(e => e.id === id ? { ...e, note } : e)); }
 const opened = new Map(sheet?.entries.map(e => [e.id, e]) ?? []);
 function entryView(entry: SheetEntry, index: number) {
  const candidate = opened.get(entry.id); const source = candidate?.reference === entry.reference && candidate.hit_ids.join(',') === entry.hit_ids.join(',') ? candidate : undefined;
  const hits = source?.blocked ? [] : source?.hits ?? [];
  return <View key={`${preview?'preview':'edit'}:${entry.id}`} testID={`sheet-entry-${entry.reference}`} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 16, gap: 12 }}>
   <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{index + 1}. {entry.reference}</Text>
   {!source && <Paragraph>Recheck access to view this passage.</Paragraph>}{source?.blocked && <Notice error>This source is no longer approved. Its text is unavailable.</Notice>}
   <View style={{ flexDirection: !docked && width >= 760 ? 'row' : 'column', gap: 18 }}>
    {[...hits].sort((a, b) => Number(b.language === 'he') - Number(a.language === 'he')).filter(h => language === 'BOTH' || (language === 'HEBREW' ? h.language === 'he' : h.language !== 'he')).map(hit => {
     const segment = indexedPassage(passages, hit, entry.reference);
     return <View key={hit.id} style={{ flex: !docked && width >= 760 ? 1 : undefined, minWidth: 0, gap: 8 }}>{showEditions&&<Text style={{ color: colors.muted, fontSize: 11 }}>{hit.version_title} · {String(hit.provenance_metadata.license ?? 'Unspecified')} · Sefaria</Text>}{segment && <FormattedPassage text={segment.text} format={segment.format} rtl={hit.language === 'he'} fontSize={preview?20:18} expandNotes={preview} />}</View>;
    })}
   </View>
    {preview?!!entry.note&&<View style={{padding:12,backgroundColor:colors.paper,gap:6}}><Text style={{fontSize:12,color:colors.muted,fontWeight:'600'}}>Learning note</Text><Text selectable style={{color:colors.ink,lineHeight:24}}>{entry.note}</Text></View>:<Field label={`Your note for ${entry.reference}`} editable={!busy} multiline maxLength={10000} value={entry.note} onChangeText={value => updateNote(entry.id, value)} placeholder="A question, idea or discussion prompt…" />}
   {!preview&&<View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
    <Small title="Move up" label={`Move ${entry.reference} up`} disabled={busy || index === 0} onPress={() => { setEntries(v => moveSheetEntry(v, index, -1)); setDirty(true); }} />
    <Small title="Move down" label={`Move ${entry.reference} down`} disabled={busy || index === entries.length - 1} onPress={() => { setEntries(v => moveSheetEntry(v, index, 1)); setDirty(true); }} />
    <Small title="Remove" label={`Remove ${entry.reference}`} disabled={busy} onPress={() => { setEntries(v => v.filter(e => e.id !== entry.id)); setDirty(true); }} />
    {!!hits.length && onOpen && <Small title="Open in tab ↗" label={`Open sheet passage ${entry.reference}`} disabled={busy} onPress={() => onOpen(entry.reference, hits)} />}
   </View>}
  </View>;
 }
 const content = <SafeAreaView style={{ flex: 1, minHeight:0, minWidth:0, overflow:'hidden', backgroundColor: colors.paper }} edges={embedded?['bottom']:['top','bottom']}>
  <View style={{ padding: 16, borderBottomWidth: 1, borderColor: colors.line, gap: 10 }}>
   <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Text style={{ fontSize: 22, color: colors.ink, fontWeight: '700' }}>{collecting?'Add to source sheet':preview?'Sheet preview':'Source sheets'}</Text><Small title={preview?"Close preview":collecting?"Cancel":"Close"} label={preview?"Close preview":collecting?"Cancel collection":"Close source sheets"} disabled={busy} onPress={close} /></View>
   {!collecting&&<View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Small title="All sheets" disabled={busy} onPress={()=>{restore.current=0;setScreen('LIST');}}/><Small title="New sheet" disabled={busy} onPress={()=>leave(create)}/>{preview&&<Small title="Back to editing" onPress={backToEditor}/>}</View>}
   {!collecting&&!picker&&<View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{!preview&&<><Small title="Save" label="Save sheet" disabled={busy||!dirty||!title.trim()} onPress={()=>{void save();}}/><Small title="Preview" label="Preview sheet" disabled={busy||!selected||!entries.length} onPress={()=>{void openPreview();}}/></>}<Small title="Print" label="Print / Save PDF" disabled={busy||dirty||!selected||!entries.length} onPress={()=>{void print();}}/></View>}
   {busy && <Paragraph>Checking sources and saving your work…</Paragraph>}{error && <Notice error>{error}</Notice>}{!!notice && <Notice>{notice}</Notice>}
  </View>
  <ScrollView ref={scroll} testID="source-sheet-scroll" scrollEventThrottle={50} onScroll={event=>{if(screen==='EDITOR'&&!collecting&&!busy&&restore.current===null)editorY.current=event.nativeEvent.contentOffset.y;}} style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16, maxWidth: 1100, width: '100%', alignSelf: 'center' }}>
   {collecting ? <>
    <Paragraph>Choose a destination. Your most recently updated sheet is selected first.</Paragraph>{!destination&&<Paragraph>Loading your source sheets…</Paragraph>}
    {pending.map(e=><Text key={e.id} style={{color:colors.muted}}>{e.reference}</Text>)}
    {ordered.map((s,i)=><Choice key={s.id} label={`${s.title} · ${s.count} sources${i===0?' · Most recent':''}`} selected={destination===s.id} onPress={()=>setDestination(s.id)}/>)}
    <Choice label="New source sheet" selected={destination==='NEW'} onPress={()=>setDestination('NEW')}/>
    {destination==='NEW'&&<Field label="New source sheet title" value={newTitle} onChangeText={setNewTitle} maxLength={200}/>}
    <Button title={dirty&&destination===selected?'Save changes and add passages':'Add to selected sheet'} disabled={busy||!destination||(destination==='NEW'&&!newTitle.trim())} onPress={()=>{void addToDestination();}}/>
   </> : picker ? <>
    {(selected||dirty)&&<Button title="Return to current sheet" secondary onPress={backToEditor}/>}
    <Paragraph>Collect exact passages and your own learning notes. Sheets are private to your account.</Paragraph>
    <Button title="Create source sheet" disabled={busy} onPress={() => leave(create)} />
    {!!pending.length && <Notice>{pending.length} selected passage{pending.length === 1 ? '' : 's'} ready. Choose a sheet or create one.</Notice>}
    {ordered.map(s => <Button key={s.id} title={`${s.title} · ${s.count} sources`} secondary disabled={busy} onPress={() => { if(s.id===selected)void choose(s.id);else leave(() => { void choose(s.id); }); }} />)}
    {!list.length && <Paragraph>Your source sheets will appear here, across learning sessions.</Paragraph>}
   </> : <>
    {preview?<View testID="sheet-preview-heading" style={{gap:12}}><Text style={{fontSize:28,fontWeight:'700',color:colors.ink}}>{title}</Text>{!!introduction&&<Text style={{fontSize:16,lineHeight:25,color:colors.muted}}>{introduction}</Text>}</View>:details ? <><Field label="Sheet title" editable={!busy} maxLength={200} value={title} onChangeText={v => { setTitle(v); setDirty(true); }} /><Field label="Introduction / learning goal" editable={!busy} multiline maxLength={10000} value={introduction} onChangeText={v => { setIntroduction(v); setDirty(true); }} placeholder="What will you explore together?" /><Small title="Hide sheet details" disabled={busy} onPress={() => setDetails(false)} /></> : <View style={{ gap: 8 }}><Text style={{ fontSize: 21, fontWeight: '600', color: colors.ink }}>{title}</Text>{!!introduction && <Text numberOfLines={2} style={{ fontSize: 14, lineHeight: 22, color: colors.muted }}>{introduction}</Text>}<Small title="Edit sheet details" disabled={busy} onPress={() => setDetails(true)} /></View>}
    {dirty && <Paragraph>Unsaved changes · save before printing or switching sheets.</Paragraph>}
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{(['BOTH', 'HEBREW', 'ENGLISH'] as const).map(value => <Choice key={value} label={value === 'BOTH' ? 'Both languages' : value === 'HEBREW' ? 'Hebrew' : 'English'} selected={language === value} onPress={() => setLanguage(value)} />)}</View>
    <CheckOption label="Show edition names" checked={showEditions} onChange={()=>setShowEditions(value=>!value)}/><Text style={{fontSize:12,color:colors.muted}}>Applies to preview and print. Exact references are always included.</Text>
    {!entries.length && <View style={{ paddingVertical: 20, gap: 10 }}><Text style={{ fontSize: 20, fontWeight: '600', color: colors.ink }}>Build a source trail</Text><Paragraph>Select passages in a reading tab, then choose “Add to sheet”. You can include a pasuk, a sugya or an exact commentary passage.</Paragraph></View>}
    <View testID={preview?"sheet-preview":"sheet-editor"} style={{gap:16}}>{entries.map(entryView)}</View>
   </>}
  </ScrollView>
  {confirm && <View accessibilityRole="alert" style={{ padding: 16, gap: 10, backgroundColor: '#FFF1D8', borderTopWidth: 1, borderColor: colors.line }}><Paragraph>You have unsaved changes. Save them before leaving, or discard this draft.</Paragraph><Button title="Keep editing" onPress={() => setConfirm(null)} /><Button title="Discard unsaved changes" secondary onPress={() => { const action = confirm; setTitle(sheet?.title ?? ''); setIntroduction(sheet?.introduction ?? ''); setEntries(sheet?.entries ?? []); setDirty(false); setConfirm(null); action(); }} /></View>}
 </SafeAreaView>;
 if (embedded || docked) return visible ? <View style={{flex:embedded?1:undefined,width:docked?390:undefined,minHeight:0,minWidth:0,borderLeftWidth:docked?1:0,borderColor:colors.line}}>{content}</View> : null;
 return <Modal visible={visible} animationType="slide" onRequestClose={close}>{content}</Modal>;
}
function Small({ title, label, disabled = false, onPress }: { title: string; label?: string; disabled?: boolean; onPress: () => void }) {
 return <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ paddingVertical: 12, paddingHorizontal: 8, minHeight: 44, opacity: disabled ? .45 : 1 }}><Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{title}</Text></Pressable>;
}
