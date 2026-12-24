import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BulkEditionPreview, EditionChoice, LibraryCategory, LibraryWork } from '../domain/library';
import { applyEdition, bulkEditionTargets, requestEditionIndex } from '../services/library';
import { messageOf } from '../services/auth/controller';
import { Button, Card, colors, Field, Notice, Paragraph } from './ui';
import { Choice, SectionTitle } from './learning-ui';

export function BulkEditionReview({work,editions,categories,blocked,onSaved}:{work:LibraryWork;editions:EditionChoice[];categories:LibraryCategory[];blocked:boolean;onSaved:()=>Promise<void>}) {
  const [open,setOpen]=useState(false),[stage,setStage]=useState<'EDITION'|'CATEGORY'|'REVIEW'>('EDITION');
  const [edition,setEdition]=useState<EditionChoice|null>(null),[category,setCategory]=useState<LibraryCategory|null>(null);
  const [query,setQuery]=useState(''),[preview,setPreview]=useState<BulkEditionPreview|null>(null),[selected,setSelected]=useState<string[]>([]);
  const [makeDefault,setMakeDefault]=useState(false),[showUnavailable,setShowUnavailable]=useState(false);
  const [working,setWorking]=useState(false),[saving,setSaving]=useState(false),[progress,setProgress]=useState('');
  const [error,setError]=useState<string|null>(null),[notice,setNotice]=useState<string|null>(null);
  const generation=useRef(0);
  useEffect(()=>()=>{generation.current++;},[]);
  const available=editions.filter(e=>e.allowed);
  function close(){if(saving)return;generation.current++;setOpen(false);setWorking(false);}
  async function prepare(scope:LibraryCategory){
    if(!edition)return;const run=++generation.current;
    setCategory(scope);setStage('REVIEW');setPreview(null);setSelected([]);setMakeDefault(false);setQuery('');setError(null);setWorking(true);setProgress('Finding books…');
    try{
      const initial=await bulkEditionTargets(edition.version_key,scope.key);if(run!==generation.current)return;
      setPreview(initial);
      if(initial.index&&initial.index.fresh<initial.index.total)void requestEditionIndex(scope.key,edition.version_key).then(index=>{if(run===generation.current)setPreview(p=>p?{...p,index}:p);}).catch(()=>{if(run===generation.current)setError('Background refresh could not start. Stored matches are still available; retry the refresh.');});
    }catch(e){if(run===generation.current)setError(messageOf(e));}finally{if(run===generation.current)setWorking(false);}
  }
  useEffect(()=>{
    if(!open||stage!=='REVIEW'||!category||!edition||saving||selected.length||!preview?.index||!(preview.index.queued+preview.index.running))return;
    let active=true;const run=generation.current;
    const timer=setInterval(()=>{void bulkEditionTargets(edition.version_key,category.key).then(next=>{if(active&&run===generation.current)setPreview(next);}).catch(()=>{});},5000);
    return()=>{active=false;clearInterval(timer);};
  },[open,stage,category,edition,saving,selected.length,preview?.index]);
  const matches=preview?.works.filter(w=>!!w.version_key&&!w.blocked&&!w.needs_check)??[];
  const visible=(showUnavailable?preview?.works??[]:matches).filter(w=>`${w.title} ${w.he_title}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const scopes=categories.filter(c=>query.trim()?c.path.join(' / ').toLocaleLowerCase().includes(query.toLocaleLowerCase()):work.category_keys.includes(c.key)).slice(0,40);
  async function save(){
    if(!edition||!category||!preview||!selected.length)return;setSaving(true);setError(null);
    try{const result=await applyEdition(edition.version_key,category.key,preview.revision,selected,makeDefault);setNotice(`Applied ${edition.versionTitle} to ${result.applied} ${result.applied===1?'book':'books'}${makeDefault?' as the default':''}.`);setOpen(false);setPreview(null);await onSaved();}
    catch(e){setError(messageOf(e));}finally{setSaving(false);}
  }
  return <>
    <Card><SectionTitle>Use an edition across books</SectionTitle><Paragraph>Apply a saved Hebrew text or translation to selected books in Torah, Tanakh, Bavli, or another category. Review exact matches before saving.</Paragraph>
      {!work.approved&&<Paragraph>Approve this work and save an allowed edition first.</Paragraph>}
      <Button title="Apply an edition to other books" secondary disabled={blocked||!work.approved||!available.length} onPress={()=>{setStage('EDITION');setEdition(null);setCategory(null);setQuery('');setPreview(null);setError(null);setNotice(null);setOpen(true);}} />
      {notice&&<Notice>{notice}</Notice>}
    </Card>
    <Modal visible={open} animationType="slide" onRequestClose={close}><SafeAreaView style={{flex:1,backgroundColor:colors.paper}}><View style={{flex:1,padding:20,gap:12,width:'100%',maxWidth:920,alignSelf:'center'}}>
      <SectionTitle>Apply edition across books</SectionTitle><Button title={working?'Cancel review':'Close bulk review'} secondary disabled={saving} onPress={close}/>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14,paddingBottom:28}}>
        {error&&<Notice error>{error}</Notice>}
        {stage==='EDITION'&&<><Paragraph>1. Choose an edition saved as allowed for {work.title}.</Paragraph>{available.map(e=><Button key={e.version_key} title={`${e.languageFamilyName} · ${e.versionTitle}`} secondary onPress={()=>{setEdition(e);setStage('CATEGORY');setQuery('');}}/>)}</>}
        {edition&&stage!=='EDITION'&&<><Text style={{color:colors.ink,fontWeight:'600'}}>{edition.languageFamilyName} · {edition.versionTitle}</Text><Paragraph>Allowed for {work.title}. Only this exact edition and language will match.</Paragraph></>}
        {stage==='CATEGORY'&&<><Paragraph>2. Choose a category, including its subcategories. Search to find another part of the library.</Paragraph><Field label="Find a category" value={query} onChangeText={setQuery}/>{scopes.map(c=><Button key={c.key} title={`${c.path.join(' / ')} · ${c.total} books`} secondary onPress={()=>{void prepare(c);}}/>)}{!scopes.length&&<Paragraph>No matching categories.</Paragraph>}<Button title="Choose another edition" secondary onPress={()=>setStage('EDITION')}/></>}
        {stage==='REVIEW'&&<>
          <Text style={{color:colors.ink,fontWeight:'600'}}>Scope: {category?.path.join(' / ')}</Text>
          {working?<Notice>{progress} · No approvals are being changed.</Notice>:<>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button title="Change category" secondary disabled={saving} onPress={()=>{setStage('CATEGORY');setQuery('');setPreview(null);}}/>
            {category&&<Button title="Reload index matches" secondary disabled={saving} onPress={()=>{void prepare(category);}}/>}</View>
            {preview&&<>
              {preview.index&&<><Notice>Shared edition index: {preview.index.indexed} / {preview.index.total} books indexed · {preview.index.queued+preview.index.running} refreshing in the background{preview.index.failed?` · ${preview.index.failed} need a retry`:''}. Matches update automatically until you select books.</Notice>
                <Button title="Refresh scope in background" secondary disabled={saving} onPress={()=>{if(!category||!edition)return;void requestEditionIndex(category.key,edition.version_key,true).then(index=>setPreview(p=>p?{...p,index}:p)).catch(e=>setError(messageOf(e)));}}/>
              </>}
              <Paragraph>Review: {matches.length} exact matches · {preview.works.length-matches.length} unavailable or blocked · {selected.length} selected. Applying an edition also approves the checked books for learning.</Paragraph>
              <Choice label="Also make this the default edition" selected={makeDefault} disabled={saving} onPress={()=>setMakeDefault(v=>!v)}/>
              {makeDefault&&<Notice>This replaces the default for this language in checked books. Other allowed editions remain allowed.</Notice>}
              <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button title="Select all matching books" secondary disabled={saving||!matches.length} onPress={()=>setSelected(matches.map(w=>w.id))}/><Button title="Clear selected books" secondary disabled={saving||!selected.length} onPress={()=>setSelected([])}/></View>
              <Field label="Find a book in this review" value={query} editable={!saving} onChangeText={setQuery}/>
              <Choice label="Show unavailable books" selected={showUnavailable} disabled={saving} onPress={()=>setShowUnavailable(v=>!v)}/>
              {visible.map(w=>{const eligible=!!w.version_key&&!w.blocked&&!w.needs_check;return <View key={w.id} style={{paddingVertical:10,borderBottomWidth:1,borderColor:colors.line,gap:6}}><Choice label={`Apply to ${w.title}`} selected={selected.includes(w.id)} disabled={saving||!eligible} onPress={()=>setSelected(ids=>ids.includes(w.id)?ids.filter(id=>id!==w.id):[...ids,w.id])}/><Text style={{color:colors.muted}}>{w.he_title} · {w.blocked?'Blocked by policy':w.needs_check?'Editions not checked':!w.version_key?'Exact edition not available':w.allowed?(w.preferred?'Already allowed · current default':'Already allowed'):'Will be allowed'}{w.approved?'':eligible?' · Book will also be approved':' · Book not approved'}</Text></View>;})}
            </>}
          </>}
        </>}
      </ScrollView>
      {stage==='REVIEW'&&preview&&!working&&<View style={{paddingTop:10,borderTopWidth:1,borderColor:colors.line}}><Button title={`Apply to ${selected.length} selected ${selected.length===1?'book':'books'}`} disabled={saving||blocked||!selected.length} onPress={()=>{void save();}}/></View>}
    </View></SafeAreaView></Modal>
  </>;
}
