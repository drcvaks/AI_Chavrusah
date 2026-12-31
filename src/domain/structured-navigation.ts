import type {ContentSection,ReadingDivision} from './library';
import {referenceAddress} from '../../supabase/functions/_shared/library/navigation';
export function sectionsInDivision(contents:ContentSection[],division:ReadingDivision,title:string):ContentSection[] {
 const start=referenceAddress(division.startRef,title),end=referenceAddress(division.endRef,title);if(!start||!end)return [];
 return contents.filter(node=>{const address=referenceAddress(node.reference,title);return address&&address[0]>=start[0]&&address[0]<=end[0];});
}
export function supportsReadingNavigation(title:string,contents:ContentSection[]) {
 return ['Genesis','Exodus','Leviticus','Numbers','Deuteronomy'].includes(title)||contents.some(node=>/ \d+[ab]$/.test(node.reference));
}
