import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { View, useWindowDimensions } from 'react-native';

type Size = { width: number; height: number };
const ContentSize = createContext<Size | null>(null);

// Responsive screens use their available canvas, including a collapsed/expanded
// app sidebar, rather than assuming that they own the entire browser window.
export function ContentViewport({children}: PropsWithChildren) {
 const [size,setSize]=useState<Size|null>(null);
 return <View testID="app-content" style={{flex:1,minWidth:0,minHeight:0,position:'relative'}} onLayout={({nativeEvent:{layout}})=>setSize(old=>old?.width===layout.width&&old.height===layout.height?old:{width:layout.width,height:layout.height})}>
  <ContentSize.Provider value={size}>{children}</ContentSize.Provider>
 </View>;
}
export function useContentDimensions() {
 const window = useWindowDimensions();
 const content = useContext(ContentSize);
 return {...window,...content};
}
