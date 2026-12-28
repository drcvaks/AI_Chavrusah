import {plainText} from './catalog.ts';

export interface PassageRun {text:string;italic?:boolean;bold?:boolean;underline?:boolean;superscript?:boolean;noteId?:string}
export interface PassageNote {id:string;label:string;paragraphs:PassageRun[][]}
export interface PassageFormatting {paragraphs:PassageRun[][];notes:PassageNote[]}
interface Node {tag:string;classes:string[];text?:string;children:Node[]}
type Emphasis=Pick<PassageRun,'italic'|'bold'|'underline'|'superscript'>;
// Decode once, preserving literal angle brackets as text. No HTML is rendered.
const decode=(text:string)=>plainText(text.replace(/</g,'&lt;').replace(/>/g,'&gt;'));
const hidden=new Set(['script','style','iframe','object','template']);

export function formatPassage(raw:string):PassageFormatting {
 if(raw.length>400000)throw new Error('Passage formatting is too large.');
 const root:Node={tag:'root',classes:[],children:[]},stack=[root];let nodes=0;
 const source=raw.replace(/<(script|style|iframe|object|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const tokens=source.match(/<!--[\s\S]*?-->|<\/?[A-Za-z](?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</g)??[];
 for(const token of tokens){
  if(++nodes>20000||stack.length>48)throw new Error('Passage formatting is too complex.');
  if(token.startsWith('<!--'))continue;
  const tag=token.match(/^<(\/)?([A-Za-z][\w:-]*)\b/);
  if(!tag){stack[stack.length-1].children.push({tag:'text',classes:[],text:decode(token),children:[]});continue;}
  const name=tag[2].toLowerCase();
  if(tag[1]){const index=stack.map(n=>n.tag).lastIndexOf(name);if(index>0)stack.length=index;continue;}
  const attribute=token.match(/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const node:Node={tag:name,classes:decode(attribute?.[1]??attribute?.[2]??attribute?.[3]??'').split(/\s+/),children:[]};
  stack[stack.length-1].children.push(node);
  if(!['br','hr','img','input','meta','link','wbr'].includes(name)&&!token.endsWith('/>'))stack.push(node);
 }
 const notes:PassageNote[]=[];let serial=0;
 function convert(children:Node[],inNote=false):PassageRun[][] {
  const paragraphs:PassageRun[][]=[[]];let pending:{id:string;label:string}|null=null;
  const line=()=>paragraphs[paragraphs.length-1];
  const split=()=>{if(line().some(r=>r.text.trim()))paragraphs.push([]);};
  function emit(text:string,style:Emphasis){
   if(!text)return;if(text.trim())pending=null;
   const prior=line()[line().length-1];
   if(prior&&!prior.noteId&&!!prior.italic===!!style.italic&&!!prior.bold===!!style.bold&&!!prior.underline===!!style.underline&&!!prior.superscript===!!style.superscript)prior.text+=text;
   else line().push({text,...style});
  }
  function flatten(node:Node):string{return node.text??node.children.map(flatten).join('');}
  function visit(node:Node,style:Emphasis={}){
   if(hidden.has(node.tag))return;
   if(node.tag==='text'){emit(node.text??'',style);return;}
   if(!inNote&&node.classes.includes('footnote-marker')){
    const label=flatten(node).trim();if(!label)return;
    pending={id:`note-${++serial}`,label};line().push({text:`[${label}]`,noteId:pending.id});return;
   }
   if(!inNote&&node.classes.includes('footnote')){
    const note=pending??{id:`note-${++serial}`,label:'Note'};
    if(!pending)line().push({text:'[note]',noteId:note.id});
    notes.push({...note,paragraphs:convert(node.children,true)});pending=null;return;
   }
   if(node.tag==='br'||node.tag==='hr'){split();return;}
   const block=['p','div','blockquote','li','h1','h2','h3','h4'].includes(node.tag);
   if(block)split();
   const next={...style,...(['i','em'].includes(node.tag)?{italic:true}:{}),...(['b','strong','h1','h2','h3','h4'].includes(node.tag)?{bold:true}:{}),...(node.tag==='u'?{underline:true}:{}),...(node.tag==='sup'?{superscript:true}:{})};
   for(const child of node.children)visit(child,next);
   if(block)split();
  }
  for(const node of children)visit(node);
  return paragraphs.filter(p=>p.some(r=>r.text.trim())).map(p=>{
   const copy=p.map(r=>({...r}));if(copy.length){copy[0].text=copy[0].text.trimStart();copy[copy.length-1].text=copy[copy.length-1].text.trimEnd();}return copy.filter(r=>r.text);
  });
 }
 const paragraphs=convert(root.children);
 return {paragraphs,notes};
}
export function formattedPlainText(format:PassageFormatting){
 const text=(paragraphs:PassageRun[][])=>paragraphs.map(p=>p.map(r=>r.text).join('')).join('\n\n');
 return text(format.paragraphs)+(format.notes.length?'\n\n'+format.notes.map(n=>`[${n.label}] ${text(n.paragraphs)}`).join('\n\n'):'');
}
