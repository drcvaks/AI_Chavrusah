import { record } from './catalog.ts';
export interface LinkedReference { reference: string; anchor: string }
export function linkReferences(value: unknown):{title:string;reference:string;anchor:string}[]{
 if(!Array.isArray(value))throw new Error('Connected source metadata unavailable.');
 return value.flatMap(raw=>{const link=record(raw);return link.category==='Commentary'&&typeof link.index_title==='string'&&typeof link.ref==='string'&&link.ref.length<=300&&typeof link.anchorRef==='string' ? [{title:link.index_title,reference:link.ref,anchor:link.anchorRef}] : [];});
}
