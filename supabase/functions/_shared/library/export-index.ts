import {record,required} from './catalog.ts';
// Export names are sanitized filenames, not trusted version identities.
export function normalizeExportMetadata(value:unknown){
  const root=record(value),date=required(root.generated_at);
  if(!Number.isFinite(Date.parse(date))||!Array.isArray(root.books)||root.books.length<100)throw new Error('Export index is incomplete.');
  const entries=new Map<string,{title:string;bucket:string;filename:string}>();
  for(const raw of root.books){const row=record(raw);const title=required(row.title);
    if(typeof row.versionTitle!=='string')throw new Error('Unrecognized export metadata.');
    const filename=row.versionTitle;
    if(filename==='merged'||!filename.trim())continue;
    const bucket=row.language==='Hebrew'?'he':row.language==='English'?'en':null;
    if(!bucket||title.length>1000||filename.length>1000)throw new Error('Unrecognized export metadata.');
    entries.set(JSON.stringify([title,bucket,filename]),{title,bucket,filename});
  }
  return {date,entries:[...entries.values()]};
}
