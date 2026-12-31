export type BilingualLayout='HEBREW_RIGHT'|'HEBREW_LEFT'|'STACKED';
export interface ReadingAppearance {layout:BilingualLayout;fontSize:number;vowels:boolean;cantillation:boolean;aliyot:boolean}
export const defaultReadingAppearance:ReadingAppearance={layout:'HEBREW_RIGHT',fontSize:21,vowels:true,cantillation:true,aliyot:false};
export function parseReadingAppearance(raw:string|null):ReadingAppearance {
 try{const v=JSON.parse(raw??'null');if(!v||typeof v!=='object')return {...defaultReadingAppearance};return {layout:['HEBREW_RIGHT','HEBREW_LEFT','STACKED'].includes(v.layout)?v.layout:defaultReadingAppearance.layout,fontSize:typeof v.fontSize==='number'&&Number.isFinite(v.fontSize)?Math.max(15,Math.min(33,v.fontSize)):21,vowels:typeof v.vowels==='boolean'?v.vowels:true,cantillation:typeof v.cantillation==='boolean'?v.cantillation:true,aliyot:typeof v.aliyot==='boolean'?v.aliyot:false};}catch{return {...defaultReadingAppearance};}
}
// Display-only: keep consonants, punctuation and the untouched source record.
export function displayHebrew(text:string,options:Pick<ReadingAppearance,'vowels'|'cantillation'>):string {
 if(options.vowels&&options.cantillation)return text;
 let value=text.normalize('NFD');
 if(!options.cantillation)value=value.replace(/[\u0591-\u05AF\u05BD]/g,'');
 if(!options.vowels)value=value.replace(/[\u05B0-\u05BC\u05C1\u05C2\u05C4\u05C5\u05C7]/g,'');
 return value.normalize('NFC');
}
export const hasVowels=(text:string)=>/[\u05B0-\u05BC\u05C1\u05C2\u05C7]/.test(text.normalize('NFD'));
export const hasCantillation=(text:string)=>/[\u0591-\u05AF\u05BD]/.test(text);
