import type {Line,Mark,Page,Place} from './types';
import type {ReadingUnit} from './fragments';
import {chaptersForBook} from './fragments';

export function legacyPages(units:ReadingUnit[],bookId:string):Page[]{
 const chapters=chaptersForBook(units.filter(u=>u.kind==='chapter'),bookId);
 const fragments=units.filter(u=>u.kind==='paragraph'&&u.bookId===bookId);
 if(!chapters.length)return chaptersForBook(fragments,bookId).map(u=>({title:u.title,href:u.sourceHref,lines:[{index:u.startBlock,tag:'p',text:u.text}]}));
 const byFile=new Map<string,ReadingUnit[]>();
 for(const f of fragments){
  if(!byFile.has(f.sourceHref))byFile.set(f.sourceHref,[]);
  byFile.get(f.sourceHref)!.push(f);
 }
 return chapters.map(c=>{
  const blocks=(byFile.get(c.sourceHref)??[]).filter(f=>f.startBlock>=c.startBlock&&f.startBlock<=c.endBlock).sort((a,b)=>a.startBlock-b.startBlock);
  const lines:Line[]=blocks.map(f=>({index:f.startBlock,tag:'p',text:f.text}));
  if(!lines.length)lines.push({index:c.startBlock,tag:'p',text:c.text});
  return {title:c.title,href:c.sourceHref,lines};
 });
}
export function locate(pages:Page[],href:string,index?:number):Place|undefined{
 const [path,id]=href.split('#');
 for(const [page,p] of pages.entries()){
  if(p.href!==path)continue;
  const line=index!==undefined?p.lines.findIndex(l=>l.index===index):id?p.lines.findIndex(l=>l.anchor===id):0;
  if(line>=0)return {page,line};
 }
}
export function splitHighlight(text:string,line:number,marks:Mark[]){
 const ranges=marks.flatMap(m=>m.start!==undefined&&line>=m.line&&line<=(m.endLine??m.line)
  ?[[line===m.line?m.start:0,line===m.endLine?m.end??text.length:text.length]]:[]);
 const edges=[...new Set([0,text.length,...ranges.flat()])].sort((a,b)=>a-b);
 return edges.slice(1).map((end,i)=>({text:text.slice(edges[i],end),marked:ranges.some(([a,b])=>a<=edges[i]&&b>=end)}));
}
export function searchBook(pages:Page[],term:string){
 const matches:{page:number;line:number;text:string}[]=[];
 const q=term.trim().toLowerCase();
 if(!q)return matches;
 for(const [page,p] of pages.entries())for(const [line,l] of p.lines.entries()){
  const i=l.text.toLowerCase().indexOf(q);
  if(i>=0)matches.push({page,line,text:l.text.slice(Math.max(0,i-24),i+q.length+48)});
  if(matches.length>=100)return matches;
 }
 return matches;
}
// A legacy page starts at a filtered chapter, whereas EPUB pages include headings and front matter.
export function reanchor<T extends Place & {endLine?:number;title:string}>(place:T,old:Page[],pages:Page[]):T{
 const before=old[place.page];
 if(!place.legacy)return place;
 const href=place.origin?.href??before?.href;
 const index=place.origin?.index??before?.lines[place.line]?.index;
 if(!href||index===undefined)return place;
 const pos=locate(pages,href,index);
 if(!pos)return place;
 const next={...place,...pos,legacy:false,title:pages[pos.page].title};
 if(place.endLine!==undefined){
  const end=locate(pages,href,place.origin?.last??before?.lines[place.endLine]?.index);
  next.endLine=end?.page===pos.page?end.line:pages[pos.page].lines.length-1;
 }
 return next;
}
