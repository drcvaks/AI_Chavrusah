import { expect, it } from 'vitest';
import { recentSheets } from '../src/domain/sheet-navigation';
it('offers recently updated sheets first without modifying the source list',()=>{
 const sheets=[{id:'older',title:'Old',count:2,updated_at:'2026-01-01T00:00:00Z'},{id:'latest',title:'New',count:1,updated_at:'2026-02-01T00:00:00Z'}];
 expect(recentSheets(sheets).map(s=>s.id)).toEqual(['latest','older']);expect(sheets[0].id).toBe('older');
});
it('orders equal timestamps deterministically and puts invalid dates last',()=>{
 const sheets=['b','a','c'].map((id,i)=>({id,title:id,count:0,updated_at:i===2?'invalid':'2026-01-01T00:00:00Z'}));
 expect(recentSheets(sheets).map(s=>s.id)).toEqual(['a','b','c']);
});
