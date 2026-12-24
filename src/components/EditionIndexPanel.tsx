import {useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import type {EditionIndexStatus} from '../domain/library';
import {editionIndexStatus,requestEditionIndex} from '../services/library';
import {messageOf} from '../services/auth/controller';
import {Button,colors,Notice} from './ui';

export function EditionIndexPanel(){
 const [status,setStatus]=useState<EditionIndexStatus|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 useEffect(()=>{let active=true;const load=()=>{void editionIndexStatus().then(s=>{if(active)setStatus(s);}).catch(e=>{if(active)setError(messageOf(e));});};load();const timer=setInterval(load,15000);return()=>{active=false;clearInterval(timer);};},[]);
 return <View style={{padding:12,borderWidth:1,borderColor:colors.line,borderRadius:10,gap:8,flexDirection:'row',flexWrap:'wrap',alignItems:'center'}}>
  <View style={{flex:1,minWidth:220,gap:6}}><Text style={{color:colors.ink}}>Shared edition index{status?`: ${status.indexed} / ${status.total} books indexed · ${status.queued+status.running} refreshing${status.failed?` · ${status.failed} need a retry`:''}`:' · Loading status…'}</Text>
  <Text style={{color:colors.muted,fontSize:13}}>Refreshes run in the background and do not change approvals.</Text></View>
  <Button title="Update shared edition index" secondary disabled={busy} onPress={()=>{setBusy(true);setError(null);void requestEditionIndex().then(setStatus).catch(e=>setError(messageOf(e))).finally(()=>setBusy(false));}}/>
  {error&&<Notice error>{error}</Notice>}
 </View>;
}
