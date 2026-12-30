import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listSourceSheets, openSourceSheet, saveSourceSheet } from '../services/source-sheets';
import { printSourceSheet } from '../services/source-sheets/print';
import { indexedPassage, indexSheetPassages, moveSheetEntry, sourceSheetHtml, type OpenSheetEntry, type SheetEntry, type SheetSummary, type SourceSheet } from '../domain/source-sheets';
import type { SourceHit } from '../domain/sources';
import { messageOf } from '../services/auth/controller';
import { Button, colors, Field, Notice, Paragraph } from './ui';
import { FormattedPassage } from './FormattedPassage';
import { Choice } from './learning-ui';

export function SourceSheetPanel({ visible, docked, embedded = false, accessEpoch, pending, onAdded, onClose, onOpen, onPreviewChange }: {
 visible: boolean; docked: boolean; embedded?: boolean; accessEpoch: number; pending: SheetEntry[]; onAdded: () => void; onClose: () => void;
 onOpen?: (reference: string, hits: SourceHit[]) => void; onPreviewChange?: (preview:boolean)=>void;
}) {
 const { width } = useWindowDimensions();
 const [list, setList] = useState<SheetSummary[]>([]), [selected, setSelected] = useState<string | null>(null), [sheet, setSheet] = useState<SourceSheet | null>(null);
 const [title, setTitle] = useState(''), [introduction, setIntroduction] = useState(''), [entries, setEntries] = useState<SheetEntry[]>([]), [revision, setRevision] = useState<number | null>(null);
 const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState('');
 const [picker, setPicker] = useState(true), [confirm, setConfirm] = useState<(() => void) | null>(null), [language, setLanguage] = useState<'BOTH' | 'HEBREW' | 'ENGLISH'>('BOTH');
 const [foreground, setForeground] = useState(0);
 const [details, setDetails] = useState(false);
 const [preview,setPreview]=useState(false),[showEditions,setShowEditions]=useState(true);
 useEffect(()=>{onPreviewChange?.(preview&&visible);},[preview,visible,onPreviewChange]);
 const passages = useMemo(() => indexSheetPassages(sheet?.entries.flatMap(e => e.hits) ?? []), [sheet]);
 const request = useRef(0), selectedRef = useRef(selected);
 useEffect(() => { selectedRef.current = selected; }, [selected]);
 const clearText = useCallback(() => { request.current++; setSheet(null); }, []);
 useEffect(() => { const sub = AppState.addEventListener('change', state => { clearText(); if (state === 'active') setForeground(n => n + 1); }); return () => sub.remove(); }, [clearText]);
 /* eslint-disable react-hooks/set-state-in-effect -- Clear source snapshots synchronously when external permission context changes. */
 useEffect(() => {
  let active = true; const epoch = ++request.current; setSheet(null); setBusy(false);
  if (visible) {
   void listSourceSheets().then(values => { if (active) setList(values); }).catch(e => { if (active) setError(messageOf(e)); });
   if (selectedRef.current) void openSourceSheet(selectedRef.current).then(value => { if (active && request.current === epoch) setSheet(value); }).catch(e => { if (active && request.current === epoch) setError(messageOf(e)); });
  }
  const clock = request;
  return () => { active = false; clock.current++; };
 }, [visible, accessEpoch, foreground]);
 /* eslint-enable react-hooks/set-state-in-effect */
 function leave(action: () => void) { if (dirty) setConfirm(() => action); else action(); }
 async function choose(id: string) {
  const epoch = ++request.current; setSheet(null); setBusy(true); setError(null); setNotice('');
  try { const value = await openSourceSheet(id); if (request.current !== epoch) return; setSelected(id); setSheet(value); setTitle(value.title); setIntroduction(value.introduction); setEntries(value.entries); setRevision(value.revision); setDirty(false); setPicker(false); setDetails(false); }
  catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 function create() { request.current++; setSelected(null); setSheet(null); setTitle('New source sheet'); setIntroduction(''); setEntries([]); setRevision(null); setDirty(true); setPicker(false); setDetails(true); setPreview(false); setError(null); setNotice(''); }
 async function save(nextEntries = entries, adding = false) {
  const epoch = ++request.current; setBusy(true); setError(null); setNotice('');
  try {
   const saved = await saveSourceSheet(selected, revision, title, introduction, nextEntries);
   if (request.current !== epoch) return;
   setSelected(saved.id); setRevision(saved.revision); setEntries(nextEntries); setDirty(false);
   if (adding) onAdded();
   const opened = await openSourceSheet(saved.id);
   if (request.current !== epoch) return;
   setSheet(opened); setEntries(opened.entries); setDetails(false); setNotice(adding ? 'Passages added to your sheet.' : 'Sheet saved.');
   setList(await listSourceSheets());
  } catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 async function print() {
  if (!selected) return;
  const epoch = ++request.current; setBusy(true); setError(null);
  try {
   setSheet(null);
   const fresh = await openSourceSheet(selected);
   if (request.current !== epoch) return;
   if (fresh.revision !== revision) throw new Error('The sheet changed elsewhere. Reload the saved sheet before printing.');
   setSheet(fresh); await printSourceSheet(sourceSheetHtml(fresh, language, {showEditions}));
  } catch (e) { if (request.current === epoch) setError(messageOf(e)); }
  finally { if (request.current === epoch) setBusy(false); }
 }
 async function openPreview() {
  if(!selected)return;
  const epoch=++request.current;setBusy(true);setError(null);setSheet(null);
  try {
   const fresh=await openSourceSheet(selected);
   if(request.current!==epoch)return;
   if(fresh.revision!==revision)throw new Error('The sheet changed elsewhere. Reload before previewing. Your draft is kept.');
   if(entries.some(e=>!fresh.entries.some(s=>s.id===e.id&&s.reference===e.reference&&s.hit_ids.join(',')===e.hit_ids.join(','))))throw new Error('Save new source entries before previewing.');
   setSheet(fresh);setPreview(true);setNotice('');
  }catch(e){if(request.current===epoch)setError(messageOf(e));}finally{if(request.current===epoch)setBusy(false);}
 }
 function updateNote(id: string, note: string) { setDirty(true); setEntries(values => values.map(e => e.id === id ? { ...e, note } : e)); }
 const opened = new Map(sheet?.entries.map(e => [e.id, e]) ?? []);
 function entryView(entry: SheetEntry, index: number) {
  const source: OpenSheetEntry | undefined = opened.get(entry.id);
  const hits = source?.blocked ? [] : source?.hits ?? [];
  return <View key={`${preview?'preview':'edit'}:${entry.id}`} testID={`sheet-entry-${entry.reference}`} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 16, gap: 12 }}>
   <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{index + 1}. {entry.reference}</Text>
   {!source && <Paragraph>Recheck access to view this passage.</Paragraph>}{source?.blocked && <Notice error>This source is no longer approved. Its text is unavailable.</Notice>}
   <View style={{ flexDirection: !docked && width >= 760 ? 'row' : 'column', gap: 18 }}>
    {[...hits].sort((a, b) => Number(b.language === 'he') - Number(a.language === 'he')).filter(h => language === 'BOTH' || (language === 'HEBREW' ? h.language === 'he' : h.language !== 'he')).map(hit => {
     const segment = indexedPassage(passages, hit, entry.reference);
     return <View key={hit.id} style={{ flex: !docked && width >= 760 ? 1 : undefined, minWidth: 0, gap: 8 }}>{(!preview||showEditions)&&<Text style={{ color: colors.muted, fontSize: 11 }}>{hit.version_title} · {String(hit.provenance_metadata.license ?? 'Unspecified')} · Sefaria</Text>}{segment && <FormattedPassage text={segment.text} format={segment.format} rtl={hit.language === 'he'} fontSize={preview?20:18} expandNotes={preview} />}</View>;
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
   <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Text style={{ fontSize: 22, color: colors.ink, fontWeight: '700' }}>{preview?'Sheet preview':'Source sheets'}</Text><Small title="Close" label="Close source sheets" disabled={busy} onPress={() => leave(onClose)} /></View>
   {!picker && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{preview?<Small title="Back to editing" disabled={busy} onPress={()=>setPreview(false)}/>:<Small title="All sheets" disabled={busy} onPress={() => leave(() => setPicker(true))} />}<Small title="New sheet" disabled={busy} onPress={() => leave(create)} /></View>}
   {busy && <Paragraph>Checking sources and saving your work…</Paragraph>}{error && <Notice error>{error}</Notice>}{!!notice && <Notice>{notice}</Notice>}
  </View>
  <ScrollView style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16, maxWidth: 1100, width: '100%', alignSelf: 'center' }}>
   {picker ? <>
    <Paragraph>Collect exact passages and your own learning notes. Sheets are private to your account.</Paragraph>
    <Button title="Create source sheet" disabled={busy} onPress={() => leave(create)} />
    {!!pending.length && <Notice>{pending.length} selected passage{pending.length === 1 ? '' : 's'} ready. Choose a sheet or create one.</Notice>}
    {list.map(s => <Button key={s.id} title={`${s.title} · ${s.count} sources`} secondary disabled={busy} onPress={() => leave(() => { void choose(s.id); })} />)}
    {!list.length && <Paragraph>Your source sheets will appear here, across learning sessions.</Paragraph>}
   </> : <>
    {preview?<View testID="sheet-preview-heading" style={{gap:12}}><Text style={{fontSize:28,fontWeight:'700',color:colors.ink}}>{title}</Text>{!!introduction&&<Text style={{fontSize:16,lineHeight:25,color:colors.muted}}>{introduction}</Text>}</View>:details ? <><Field label="Sheet title" editable={!busy} maxLength={200} value={title} onChangeText={v => { setTitle(v); setDirty(true); }} /><Field label="Introduction / learning goal" editable={!busy} multiline maxLength={10000} value={introduction} onChangeText={v => { setIntroduction(v); setDirty(true); }} placeholder="What will you explore together?" /><Small title="Hide sheet details" disabled={busy} onPress={() => setDetails(false)} /></> : <View style={{ gap: 8 }}><Text style={{ fontSize: 21, fontWeight: '600', color: colors.ink }}>{title}</Text>{!!introduction && <Text numberOfLines={2} style={{ fontSize: 14, lineHeight: 22, color: colors.muted }}>{introduction}</Text>}<Small title="Edit sheet details" disabled={busy} onPress={() => setDetails(true)} /></View>}
    {!preview&&!!pending.length && <Button title={`Add ${pending.length} selected passage${pending.length === 1 ? '' : 's'} to this sheet`} disabled={busy || !title.trim() || entries.length + pending.length > 150} onPress={() => { const existing = new Set(entries.map(e => `${e.reference}:${e.hit_ids.join(',')}`)); const additions = pending.filter(e => !existing.has(`${e.reference}:${e.hit_ids.join(',')}`)); void save([...entries, ...additions], true); }} />}
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{!preview&&<Button title="Save sheet" disabled={busy || !dirty || !title.trim()} onPress={() => { void save(); }} />}{!preview&&<Button title="Preview sheet" secondary disabled={busy||!selected||!entries.length} onPress={()=>{void openPreview();}}/>}<Button title="Print / Save PDF" secondary disabled={busy || dirty || !selected || !entries.length} onPress={() => { void print(); }} /><Small title="Reload saved sheet" disabled={busy || !selected} onPress={() => leave(() => { if (selected) void choose(selected); })} /></View>
    {dirty && <Paragraph>Unsaved changes · save before printing or switching sheets.</Paragraph>}
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{(['BOTH', 'HEBREW', 'ENGLISH'] as const).map(value => <Choice key={value} label={value === 'BOTH' ? 'Both languages' : value === 'HEBREW' ? 'Hebrew' : 'English'} selected={language === value} onPress={() => setLanguage(value)} />)}</View>
    <Choice label="Show edition names" selected={showEditions} onPress={()=>setShowEditions(value=>!value)}/><Text style={{fontSize:12,color:colors.muted}}>Applies to preview and print. Exact references are always included.</Text>
    {!entries.length && <View style={{ paddingVertical: 20, gap: 10 }}><Text style={{ fontSize: 20, fontWeight: '600', color: colors.ink }}>Build a source trail</Text><Paragraph>Select passages in a reading tab, then choose “Add to sheet”. You can include a pasuk, a sugya or an exact commentary passage.</Paragraph></View>}
    <View testID={preview?"sheet-preview":"sheet-editor"} style={{gap:16}}>{entries.map(entryView)}</View>
   </>}
  </ScrollView>
  {confirm && <View accessibilityRole="alert" style={{ padding: 16, gap: 10, backgroundColor: '#FFF1D8', borderTopWidth: 1, borderColor: colors.line }}><Paragraph>You have unsaved changes. Save them before leaving, or discard this draft.</Paragraph><Button title="Keep editing" onPress={() => setConfirm(null)} /><Button title="Discard unsaved changes" secondary onPress={() => { const action = confirm; setTitle(sheet?.title ?? ''); setIntroduction(sheet?.introduction ?? ''); setEntries(sheet?.entries ?? []); setDirty(false); setConfirm(null); action(); }} /></View>}
 </SafeAreaView>;
 if (embedded) return visible ? content : null;
 if (docked) return visible ? <View style={{ width: 390, borderLeftWidth: 1, borderColor: colors.line }}>{content}</View> : null;
 return <Modal visible={visible} animationType="slide" onRequestClose={() => leave(onClose)}>{content}</Modal>;
}
function Small({ title, label, disabled = false, onPress }: { title: string; label?: string; disabled?: boolean; onPress: () => void }) {
 return <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ paddingVertical: 12, paddingHorizontal: 8, minHeight: 44, opacity: disabled ? .45 : 1 }}><Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>{title}</Text></Pressable>;
}
