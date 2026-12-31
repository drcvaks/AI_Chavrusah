import {describe,expect,it} from 'vitest';
import {defaultReadingAppearance,parseReadingAppearance,displayHebrew,hasVowels,hasCantillation} from '../src/domain/reading-appearance';
import {formatPassage} from '../supabase/functions/_shared/library/formatting';
describe('reading appearance is display-only',()=>{
 const marked='שָׁל֑וֹם־עוֹלָם׃';
 it('defaults to Hebrew right and retains provided markings',()=>{expect(defaultReadingAppearance.layout).toBe('HEBREW_RIGHT');expect(displayHebrew(marked,defaultReadingAppearance)).toBe(marked);});
 it('hides accents independently of vowel points',()=>{const value=displayHebrew(marked,{vowels:true,cantillation:false});expect(hasVowels(value)).toBe(true);expect(hasCantillation(value)).toBe(false);expect(value).toContain('־');expect(value).toContain('׃');});
 it('hides vowel points without removing letters or cantillation',()=>{const value=displayHebrew(marked,{vowels:false,cantillation:true});expect(hasVowels(value)).toBe(false);expect(hasCantillation(value)).toBe(true);});
 it('can hide both kinds of marks while retaining punctuation',()=>{expect(displayHebrew(marked,{vowels:false,cantillation:false})).toBe('שלום־עולם׃');});
 it('does not invent vowels for unpointed editions',()=>{expect(displayHebrew('שלום',defaultReadingAppearance)).toBe('שלום');});
 it('does not mutate the formatted quotation, emphasis or note IDs',()=>{const source=formatPassage('<b>'+marked+'</b><sup class="footnote-marker">1</sup><i class="footnote">Note</i>');const original=JSON.stringify(source);for(const p of source.paragraphs)for(const run of p)displayHebrew(run.text,{vowels:false,cantillation:false});expect(JSON.stringify(source)).toBe(original);expect(source.paragraphs[0][0].bold).toBe(true);expect(source.notes).toHaveLength(1);});
 it('validates stored preferences and bounds font sizes',()=>{expect(parseReadingAppearance('{"layout":"fake","fontSize":999,"vowels":"no","cantillation":false}')).toEqual({...defaultReadingAppearance,fontSize:33,cantillation:false});expect(parseReadingAppearance('bad')).toEqual(defaultReadingAppearance);});
});
