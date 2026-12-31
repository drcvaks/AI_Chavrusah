import {View} from 'react-native';
import type {BilingualLayout as Layout} from '../domain/reading-appearance';
export function BilingualLayout({layout,hebrew,english,gap=24}:{layout:Layout;hebrew?:React.ReactNode;english?:React.ReactNode;gap?:number}) {
 const horizontal=layout!=='STACKED'&&!!hebrew&&!!english;
 return <View testID="bilingual-layout" style={{flexDirection:horizontal?(layout==='HEBREW_RIGHT'?'row-reverse':'row'):'column',direction:'ltr',gap}}>
  {hebrew&&<View style={{flex:horizontal?1:undefined,minWidth:0}}>{hebrew}</View>}
  {english&&<View style={{flex:horizontal?1:undefined,minWidth:0}}>{english}</View>}
 </View>;
}
