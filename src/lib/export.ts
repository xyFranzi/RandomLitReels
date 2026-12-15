import type {Like,Review} from './db';
import type {Book,Mark} from './types';
import type {ReadingUnit} from './fragments';
export function saveDownload(fileName:string,content:BlobPart,mime:string){
 const url=URL.createObjectURL(new Blob([content],{type:mime}));
 const a=document.createElement('a');a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
type Favorite=Like|{mark:Mark;createdAt:number};
type Note={time:number;chapter:string;position:string;quote:string;body?:string};
type Group={title:string;author:string;notes:Note[]};

export function notesForBook(id:string,reviews:Review[],favorites:Favorite[],units:Map<string,ReadingUnit>){
 return {
  reviews:reviews.filter(r=>units.get(r.unitId)?.bookId===id),
  favorites:favorites.filter(f=>('mark' in f?f.mark.bookId:units.get(f.unitId)?.bookId)===id)
 };
}

export function groupNotes(reviews:Review[],favorites:Favorite[],units:Map<string,ReadingUnit>,books:Map<string,Book>){
 const groups=new Map<string,Group>();
 function add(id:string,note:Note){
  const book=books.get(id);
  if(!groups.has(id))groups.set(id,{title:book?.title||'已删除的书籍',author:book?.author||'未知作者',notes:[]});
  groups.get(id)!.notes.push(note);
 }
 function addUnit(item:Review|Like){
  const u=units.get(item.unitId);
  const review='body' in item?item:undefined;
  const context=u?.text??'';
  const preview=review&&context.length>180?context.slice(0,180)+'…':context;
  add(u?.bookId??'',{time:item.createdAt,chapter:u?.title||'片段',position:u?`${u.sourceHref} #${u.startBlock}`:'',
   quote:review?.quote||preview,body:review?.body});
 }
 reviews.forEach(addUnit);
 for(const item of favorites){
  if('unitId' in item)addUnit(item);
  else{
   const m=item.mark;
   add(m.bookId,{time:item.createdAt,chapter:m.title,position:`第 ${m.page+1} 节，第 ${m.line+1} 段`,quote:m.text});
  }
 }
 for(const group of groups.values())group.notes.sort((a,b)=>b.time-a.time);
 return [...groups.values()];
}

// Source passages are plain text. Keep Markdown syntax in the reader's own comments.
const literal=(s:string)=>s.replace(/[\\`*_{}[\]<>#|~!]/g,'\\$&').replace(/^([ \t]*)(\d*)([-+.)])(?=\s)/gm,'$1$2\\$3');
const label=(s:string)=>literal(s.replace(/\s+/g,' ').trim());
export function notesMarkdown(groups:Group[],heading='##'){
 return groups.map(g=>{
  const entries=g.notes.map(n=>{
   const parts=[`${heading}# ${n.body===undefined?'喜欢':'书评'} · ${label(n.chapter)}`];
   const info=[];
   if(n.time)info.push('- 时间：'+new Date(n.time).toLocaleString('zh-CN',{hour12:false}));
   if(n.position)info.push('- 原文位置：'+label(n.position));
   if(info.length)parts.push(info.join('\n'));
   if(n.quote)parts.push(literal(n.quote.replace(/\r\n?/g,'\n')).split('\n').map(line=>'> '+line).join('  \n'));
   if(n.body)parts.push(n.body);
   return parts.join('\n\n');
  });
  return [`${heading} ${label(g.title)}`,`作者：${label(g.author)}`,...entries].join('\n\n');
 }).join('\n\n---\n\n')+'\n';
}

export async function notesZip(groups:Group[]){
 const {default:JSZip}=await import('jszip');
 const zip=new JSZip();
 const used=new Set<string>();
 for(const g of groups){
  const clean=g.title.normalize('NFC').replace(/[\\/:*?"<>|#^[\]\p{Cc}]/gu,' ').replace(/\s+/g,' ').trim();
  const base=Array.from(clean).slice(0,55).join('').replace(/^[. ]+|[. ]+$/g,'')||'未命名';
  const stem=/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(base)?'书摘 '+base:base;
  let name=stem;
  for(let i=2;used.has(name.toLowerCase());i++)name=`${stem} (${i})`;
  used.add(name.toLowerCase());
  zip.file(name+'.md',notesMarkdown([g],'#'));
 }
 return zip.generateAsync({type:'blob',compression:'DEFLATE'});
}
