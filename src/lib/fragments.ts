import type {Block,ParsedBook,Section} from './types';

export type UnitKind='paragraph'|'chapter';
export interface ReadingUnit {
 id:string; bookId:string; kind:UnitKind; sourceHref:string;
 startBlock:number; endBlock:number; title:string; text:string;
 paragraphCount:number; chapterOrder?:number; derivedFrom?:string;
}
export interface SegmentResult {fragments:ReadingUnit[]; chapters:ReadingUnit[]; diagnostics:string[];}

const wordCount=(s:string)=>s.replace(/\s+/g,'').length;
const head=(b:Block)=>/^h[1-6]$/.test(b.tag);
const boilerplate=/^(目录|目次|contents|table of contents|版权页|版权信息|图书在版编目|出版说明|出版信息|封面|扉页|copyright|all rights reserved|isbn[:：\s]|返回目录|返回总目录|点击返回|上一章|下一章|注释|脚注|索引|index$|封底)$/i;
const boilerplateClass=/(?:fnote|footnote|endnote|toc|nav|copyright|page[-_]?number|pagenum|annotation|zhusi)/i;
const excludeSection=/(?:^|\/)(?:toc|nav|cover|copyright|titlepage|contents|footnote|endnote|notes)(?:\d|[-_.\/]|$)/i;

export function isReadableBlock(b:Block):boolean {
 const t=b.text.trim();
 if(!t||head(b)||boilerplateClass.test(b.className)||boilerplate.test(t))return false;
 if(/^(?:第[一二三四五六七八九十百零〇\d]+[章节辑卷]|chapter\s+\d+|part\s+\d+)$/i.test(t))return false;
 // A date/title-only block is normally a separator rather than a reading fragment.
 if(/^(?:\d{4}年)?\d{1,2}月(?:\d{1,2}日)?(?:[，,\s]*(?:星期[一二三四五六日天]|周[一二三四五六日天]))?$/.test(t))return false;
 if(/^(?:\d{4}[-./])?\d{1,2}[-./]\d{1,2}$/.test(t))return false;
 if(/^(?:\d{4}年\d{1,2}月\d{1,2}日|\d{4}年)$/.test(t))return false;
 if(/^[-–—•*·\s\d]+$/.test(t))return false;
 return wordCount(t)>=1;
}
function candidateSection(s:Section):boolean {
 if(excludeSection.test(s.href))return false;
 const content=s.blocks.filter(isReadableBlock);
 if(!content.length)return false;
 const str=content.map(b=>b.text).join(' ');
 // TOC pages are often lists of very short navigation entries.
 const links=(s.blocks.map(b=>b.html).join('').match(/<a\b/gi)||[]).length;
 if(links>8&&links>content.length*.7)return false;
 if(/^(?:目录|contents|table of contents)\b/i.test(s.blocks.slice(0,3).map(b=>b.text).join(' ').trim()))return false;
 return wordCount(str)>=8;
}
const mk=(bookId:string,kind:UnitKind,s:Section,blocks:Block[],title:string,derivedFrom?:string):ReadingUnit=>({
 id:`${bookId}::${kind}::${s.href}::${blocks[0].index}-${blocks.at(-1)!.index}`,
 bookId,kind,sourceHref:s.href,startBlock:blocks[0].index,endBlock:blocks.at(-1)!.index,
 title,text:blocks.map(b=>b.text.trim()).join('\n\n'),paragraphCount:blocks.length,derivedFrom
});
function sectionTitle(s:Section,nav:ParsedBook['nav']):string {
 const matching=nav.find(n=>n.href.split('#')[0]===s.href);
 return s.blocks.find(head)?.text || matching?.label || s.href.split('/').at(-1) || '无题';
}
function chunkByHeading(s:Section,readables:Block[]):Block[][] {
 // h1..h3 break long XHTML into logical units; avoid page's h4+ decorations.
 const boundaries=s.blocks.filter(b=>/^h[1-3]$/.test(b.tag)&&b.text.trim());
 if(boundaries.length<2)return [readables];
 const result:Block[][]=[];
 for(let i=0;i<boundaries.length;i++){
  const from=boundaries[i].index,to=boundaries[i+1]?.index??Infinity;
  const group=readables.filter(b=>b.index>from&&b.index<to);
  if(group.length)result.push(group);
 }
 const pre=readables.filter(b=>b.index<boundaries[0].index);
 if(pre.length)result.unshift(pre);
 return result.length?result:[readables];
}
/** Local-only deterministic segmentation; paragraph and heading based. */
export function segmentBook(parsed:ParsedBook,bookId:string):SegmentResult {
 const fragments:ReadingUnit[]=[],chapters:ReadingUnit[]=[],diagnostics:string[]=[];
 const seenParagraph=new Set<string>();
 for(const section of parsed.sections){
  if(!candidateSection(section))continue;
  const isYuStyle=parsed.nav.length>100 && section.blocks.some(b=>b.className.split(/\s+/).includes('calibre_8'));
  const candidates=section.blocks.filter(b=>isReadableBlock(b)&&(!isYuStyle||!/(?:^|\s)calibre_(?:5|8)(?:\s|$)/.test(b.className)));
  for(const block of candidates){
   const item=mk(bookId,'paragraph',section,[block],sectionTitle(section,parsed.nav));
   if(!seenParagraph.has(item.id)){fragments.push(item);seenParagraph.add(item.id);}
  }
  // Prefer original XHTML/heading boundaries. When a publisher stores a whole
  // book in one XHTML, split only at paragraph boundaries to avoid unreadable megachapters.
  const pieces=chunkByHeading(section,candidates);
  for(const piece of pieces){
   let batch:Block[]=[];let characters=0;let part=0;
   const title=section.blocks.filter(b=>head(b)&&b.index<piece[0].index).at(-1)?.text||sectionTitle(section,parsed.nav);
   const flush=()=>{if(batch.length&&wordCount(batch.map(x=>x.text).join(' '))>=12){chapters.push(mk(bookId,'chapter',section,batch,part?`${title} · 续 ${part+1}`:title));part++;}batch=[];characters=0;};
   for(const block of piece){if(characters>=9500&&batch.length)flush();batch.push(block);characters+=block.text.length;}
   flush();
  }
 }
 diagnostics.push(`阅读索引：${fragments.length} 个自然段，${chapters.length} 个完整阅读单元。`);
 if(fragments.length===0)diagnostics.push('没有检测到可读正文；请检查 EPUB 结构或尝试另一版本。');
 if(chapters.length===0)diagnostics.push('没有检测到适合章节阅读的完整单元。');
 // Sections arrive in EPUB spine order. Preserve it across IndexedDB reads.
 chapters.forEach((unit,index)=>{unit.chapterOrder=index;});
 return {fragments,chapters,diagnostics};
}

const naturalOrder=new Intl.Collator('zh-CN',{numeric:true});
export function chaptersForBook(chapters:ReadingUnit[],bookId:string){
 const units=chapters.filter(c=>c.bookId===bookId);
 if(units.every(c=>c.chapterOrder!==undefined)){
  return units.sort((a,b)=>a.chapterOrder!-b.chapterOrder!);
 }
 // Older backups only contain file paths and numeric block offsets.
 return units.sort((a,b)=>naturalOrder.compare(a.sourceHref,b.sourceHref)||a.startBlock-b.startBlock);
}

/** Equal probability per book, then equal probability per fragment in that book. */
export function balancedDraw(items:ReadingUnit[],recent:string[]=[],priorBookId?:string):ReadingUnit|undefined{
 if(!items.length)return undefined;
 let pool=items.filter(x=>!recent.includes(x.id));if(!pool.length)pool=items;
 const byBook=new Map<string,ReadingUnit[]>();for(const x of pool){const a=byBook.get(x.bookId)||[];a.push(x);byBook.set(x.bookId,a);}
 const ids=[...byBook.keys()];const alternatives=ids.filter(id=>id!==priorBookId);const usable=alternatives.length?alternatives:ids;
 const book=usable[Math.floor(Math.random()*usable.length)];const candidates=byBook.get(book)!;
 return candidates[Math.floor(Math.random()*candidates.length)];
}
const words=(s:string):Set<string>=>{
 const result=new Set<string>();const low=s.toLowerCase();
 for(const w of low.match(/[a-zäöüßà-ÿ]{3,}/g)||[])result.add(w);
 // character bigrams allow Chinese search without needing an external tokenizer
 for(const group of low.match(/[\u3400-\u9fff]{2,}/g)||[])for(let i=0;i<group.length-1;i++)result.add(group.slice(i,i+2));
 return result;
};
export function sharedWords(seed:string,results:ReadingUnit[],limit=6){
 const terms=words(seed);
 const hits=new Map<string,number>();
 for(const result of results)for(const term of words(result.text)){
  if(terms.has(term)&&!/[的了是着在和也我你他她它有这那不]/.test(term))hits.set(term,(hits.get(term)??0)+1);
 }
 return [...hits].sort((a,b)=>b[1]-a[1]).slice(0,limit).map(([term])=>term);
}
export function findEchoes(seed:string,items:ReadingUnit[],exceptId?:string,limit=15):ReadingUnit[]{
 const terms=words(seed);
 const literal=seed.trim().toLowerCase();
 if(!literal)return [];
 const scores=items.filter(x=>x.id!==exceptId).map(item=>{
  if(!terms.size)return {item,score:item.text.toLowerCase().includes(literal)?1:0};
  const target=words(item.text);let overlap=0;for(const w of terms)if(target.has(w))overlap++;
  const score=overlap/Math.sqrt(Math.max(terms.size,1)*Math.max(target.size,1));
  return {item,score};
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
 // Diversity: don't let one long book monopolize the result list.
 const chosen:ReadingUnit[]=[],count=new Map<string,number>();
 for(const r of scores){const n=count.get(r.item.bookId)||0;if(n>=Math.max(2,Math.ceil(limit/3)))continue;chosen.push(r.item);count.set(r.item.bookId,n+1);if(chosen.length>=limit)break;}
 return chosen;
}
export function contextFor(item:ReadingUnit,all:ReadingUnit[],radius=2){
 const siblings=all.filter(x=>x.bookId===item.bookId&&x.sourceHref===item.sourceHref).sort((a,b)=>a.startBlock-b.startBlock);
 const index=siblings.findIndex(x=>x.id===item.id);
 return index<0?[]:siblings.slice(Math.max(0,index-radius),Math.min(siblings.length,index+radius+1));
}
