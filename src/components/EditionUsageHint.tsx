import { Text, View } from 'react-native';
import type { EditionChoice } from '../domain/library';
import { editionUsageLabel } from '../domain/edition-hints';
import { colors } from './ui';
export function EditionUsageHint({edition}:{edition:EditionChoice}){const label=editionUsageLabel(edition);return label?<View style={{alignSelf:'flex-start',maxWidth:'100%',backgroundColor:'#EAF1EB',borderRadius:8,paddingHorizontal:10,paddingVertical:7}}><Text style={{color:colors.ink,fontSize:13,lineHeight:19}}>{label}</Text></View>:null;}
