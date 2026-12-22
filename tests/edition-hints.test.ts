import { describe, expect, it } from 'vitest';
import { editionUsageLabel, orderReviewEditions } from '../src/domain/edition-hints';
import type { EditionChoice } from '../src/domain/library';
const edition:EditionChoice={version_key:'fixture:one',versionTitle:'Z shared edition',language:'he',languageFamilyName:'hebrew',license:'Synthetic',versionSource:'',allowed:false,preferred:false};
const origin={work_id:'fixture:genesis',title:'Genesis',he_title:'בראשית',preferred:true};
describe('Read-only edition hints',()=>{
 it('names the books where the exact edition is already allowed',()=>{expect(editionUsageLabel({...edition,allowed_elsewhere:[origin]})).toBe('Allowed for Genesis');expect(editionUsageLabel(edition)).toBeNull();});
 it('puts prior choices ahead of alphabetic titles and shortlist-only candidates',()=>{const shared={...edition,allowed_elsewhere:[origin]},alphabetic={...edition,version_key:'a',versionTitle:'A other edition'};expect(orderReviewEditions([alphabetic,shared],['a']).map(e=>e.version_key)).toEqual(['fixture:one','a']);});
 it('does not allow or set a default while sorting for review',()=>{const shared={...edition,allowed_elsewhere:[origin]};const choices=[{...edition,version_key:'other'},shared];orderReviewEditions(choices);expect(shared.allowed).toBe(false);expect(shared.preferred).toBe(false);expect(choices[0].version_key).toBe('other');});
 it('keeps a current saved default first among equally familiar choices',()=>{const shared={...edition,allowed_elsewhere:[origin]},saved={...shared,version_key:'saved',preferred:true,allowed:true};expect(orderReviewEditions([shared,saved])[0].version_key).toBe('saved');});
 it('keeps the hint compact when a publisher is allowed for many books',()=>{const books=['Genesis','Exodus','Leviticus','Numbers'].map(title=>({...origin,title}));expect(editionUsageLabel({...edition,allowed_elsewhere:books})).toBe('Allowed for Genesis, Exodus, Leviticus +1 more');});
});
