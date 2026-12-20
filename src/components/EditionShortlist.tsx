import { useState } from 'react';
import { View } from 'react-native';
import type { EditionChoice, ShortlistSnapshot } from '../domain/library';
import { shortlistMatches } from '../domain/reader';
import { editionShortlist } from '../services/library';
import { messageOf } from '../services/auth/controller';
import { Button, Card, Notice, Paragraph } from './ui';
import { SectionTitle } from './learning-ui';
export function EditionShortlist({workId,editions,onReview,onLoaded}:{workId:string;editions:EditionChoice[];onReview:(family:'hebrew'|'english',key:string)=>void;onLoaded:(keys:string[])=>void}){
 const [open,setOpen]=useState(false),[snapshot,setSnapshot]=useState<ShortlistSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 async function load(refresh=false){setOpen(true);setBusy(true);setError(null);try{const result=await editionShortlist(workId,refresh);setSnapshot(result);onLoaded(shortlistMatches(result,editions).flatMap(e=>e.key?[e.key]:[]));}catch(e){setError(messageOf(e));}finally{setBusy(false);}}
 return <Card><Button title={open?'Hide TorahLM shortlist':'TorahLM edition shortlist'} secondary disabled={busy} onPress={()=>{if(snapshot)setOpen(x=>!x);else void load();}} />
 {open&&<><SectionTitle>TorahLM edition shortlist</SectionTitle><Paragraph>A starting point for your review. Inclusion does not allow an edition; absence does not mean it was rejected.</Paragraph>
 {busy&&<Paragraph>Loading edition metadata…</Paragraph>}{error&&<Notice error>{error}</Notice>}
 {snapshot&&<><Paragraph>Observed {new Date(snapshot.observed_at).toLocaleString()}{'\n'}{snapshot.data.source_url}</Paragraph>
 {snapshot.data.status==='NOT_LISTED'?<Notice>This work is not listed in the current TorahLM metadata.</Notice>:shortlistMatches(snapshot,editions).map((candidate,i)=><View key={i} style={{gap:6}}><Paragraph>{candidate.title}{'\n'}{candidate.family} · {candidate.license} · {candidate.status==='MATCHED'?'Exact edition match':candidate.status==='AMBIGUOUS'?'Ambiguous match — review manually':'Not currently available in Sefaria metadata'}</Paragraph>{candidate.key&&<Button title={`Review ${candidate.title}`} secondary onPress={()=>onReview(candidate.family,candidate.key!)} />}</View>)}
 <Paragraph>Only metadata is imported. Preview text comes from the exact Sefaria edition.</Paragraph></>}
 <Button title="Refresh shortlist metadata" secondary disabled={busy} onPress={()=>{void load(true);}} /></>}
 </Card>;
}
