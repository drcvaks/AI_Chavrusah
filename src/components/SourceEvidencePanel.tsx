import { Modal, ScrollView, Text, View } from 'react-native';
import {useMemo} from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { SourceHit } from '../domain/sources';
import { hitSegment } from '../domain/reader';
import { Button, Card, colors, Paragraph } from './ui';
import { SectionTitle } from './learning-ui';
import {FormattedPassage} from './FormattedPassage';
export function SourceEvidencePanel({hits,reference,sessionId,onClose,fontSize=21}:{hits:SourceHit[];reference:string|null;sessionId:string;onClose:()=>void;fontSize?:number}){
 const passages=useMemo(()=>hits.map(hit=>({hit,segment:reference?hitSegment(hit,reference):undefined})),[hits,reference]);
 return <Modal visible={!!reference} animationType="slide" onRequestClose={onClose}><SafeAreaView style={{flex:1,backgroundColor:colors.paper}}><ScrollView contentContainerStyle={{padding:20,gap:16}}>
 <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12}}><SectionTitle>Source & evidence</SectionTitle><Button title="Close evidence" secondary onPress={onClose}/></View>
 <Paragraph>{reference}</Paragraph><Card><SectionTitle>What has been established?</SectionTitle><Paragraph>The source text and its exact edition were retrieved under the current library permissions. No interpretation, disputed reading, or practical conclusion has been assessed.</Paragraph></Card>
 {passages.map(({hit,segment})=><Card key={hit.id}><SectionTitle>{hit.language==='he'?'Hebrew / Aramaic source':'Translation'}</SectionTitle><Paragraph>{hit.title}{'\n'}{hit.version_title}{'\n'}{hit.language} · {String(hit.provenance_metadata.license??'License unspecified')}</Paragraph>
 {segment?.text.trim()?<FormattedPassage text={segment.text} format={segment.format} rtl={hit.language==='he'} fontSize={fontSize}/>:<Paragraph>{segment?'No text supplied at this position.':'This saved edition has no exact segment address for this reference. Reopen the section to refresh its segment data.'}</Paragraph>}
 <Paragraph>Retrieved {new Date(hit.retrieved_at).toLocaleString()}{'\n'}Access checked when opened. Saved passages are checked again when reopened.</Paragraph>
 <Text selectable style={{color:colors.muted,fontSize:12}}>{String(hit.provenance_metadata.api_url??'')}{'\n'}Edition source: {String(hit.provenance_metadata.version_source??'Not supplied')}</Text></Card>)}
 <Card><SectionTitle>Your interpretation</SectionTitle><Paragraph>Your reasoning belongs in your learning notes, separately from the quoted source. This panel does not label a learner or AI interpretation as verified.</Paragraph><Button title="Write a learning note" onPress={()=>{onClose();router.push({pathname:'/notes/new',params:{sessionId}});}}/></Card>
 </ScrollView></SafeAreaView></Modal>;
}
