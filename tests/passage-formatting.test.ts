import {describe,expect,it} from 'vitest';
import {formatPassage,formattedPlainText} from '../supabase/functions/_shared/library/formatting';
describe('safe passage presentation',()=>{
 it('preserves quotations in italics and keeps note references out of the sentence',()=>{
  const result=formatPassage('A <i>quoted phrase</i><sup class="footnote-marker">65</sup><i class="footnote">First Source 20:4.</i> continues.');
  expect(result.paragraphs[0]).toContainEqual({text:'quoted phrase',italic:true});
  expect(result.paragraphs[0].map(r=>r.text).join('')).toBe('A quoted phrase[65] continues.');
  expect(result.notes).toEqual([{id:'note-1',label:'65',paragraphs:[[{text:'First Source 20:4.'}]]}]);
  expect(formattedPlainText(result)).toBe('A quoted phrase[65] continues.\n\n[65] First Source 20:4.');
 });
 it('keeps bold Hebrew openings, vowel points and nested emphasis',()=>{
  const result=formatPassage('<b>וַיֹּאמֶר</b> text <strong><em>both</em></strong>');
  expect(result.paragraphs[0][0]).toEqual({text:'וַיֹּאמֶר',bold:true});expect(result.paragraphs[0].at(-1)).toEqual({text:'both',bold:true,italic:true});
 });
 it('preserves paragraph boundaries without creating empty paragraphs',()=>{expect(formatPassage('<p>One</p><p>Two<br>Three<br><br>Four</p>').paragraphs.map(p=>p.map(r=>r.text).join(''))).toEqual(['One','Two','Three','Four']);});
 it('retains inline emphasis inside a footnote without italicizing its whole container',()=>{const result=formatPassage('Text<sup class=footnote-marker>66</sup><i class=footnote>See <i>Quoted Book</i>.</i>');expect(result.notes[0].paragraphs[0]).toEqual([{text:'See '},{text:'Quoted Book',italic:true},{text:'.'}]);});
 it('keeps duplicate or nonnumeric labels distinct without inventing reference numbers',()=>{const result=formatPassage('A<sup class="footnote-marker">*</sup><i class="footnote">Note one</i>B<sup class="footnote-marker">*</sup><i class="footnote">Note two</i>');expect(result.notes.map(n=>n.id)).toEqual(['note-1','note-2']);expect(result.notes.map(n=>n.label)).toEqual(['*','*']);});
 it('preserves an orphan note rather than silently losing its text',()=>{const result=formatPassage('Text<i class="footnote">Unpaired source.</i>');expect(result.paragraphs[0].map(r=>r.text).join('')).toBe('Text[note]');expect(result.notes[0].label).toBe('Note');});
 it('never carries a marker across actual intervening prose to a later note',()=>{const result=formatPassage('Text<sup class="footnote-marker">7</sup> intervening text <i class="footnote">Orphan</i>');expect(result.notes[0].label).toBe('Note');});
 it('drops executable/hidden content and all provider-controlled attributes',()=>{const result=formatPassage('<script>hidden()</script><style>bad</style><iframe>hidden</iframe><span onclick="bad()" style="color:red">Visible</span><a href="javascript:bad()"> words</a>');expect(result).toEqual({paragraphs:[[{text:'Visible words'}]],notes:[]});expect(JSON.stringify(result)).not.toMatch(/hidden|javascript|onclick|style/);});
 it('decodes entities once and preserves literal angle brackets as text',()=>{expect(formattedPlainText(formatPassage('&lt;b&gt;literal&lt;/b&gt; &amp;lt; 2 < 3 &thinsp; &#x05D0;'))).toBe('<b>literal</b> &lt; 2 < 3 \u2009 א');});
 it('handles quoted greater-than attributes and incomplete harmless markup',()=>{expect(formattedPlainText(formatPassage('<span title="a > b">Text</span> <i>still here'))).toBe('Text still here');});
 it('bounds nesting and response size',()=>{expect(()=>formatPassage('<i>'.repeat(60)+'text')).toThrow('complex');expect(()=>formatPassage('x'.repeat(400001))).toThrow('large');});
});
