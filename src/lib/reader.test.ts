import {describe,it,expect} from 'vitest';
import {locate,reanchor,searchBook,splitHighlight,legacyPages} from './reader';
import type {Mark,Page} from './types';
import type {ReadingUnit} from './fragments';

const pages:Page[]=['甲','乙'].map((title,i)=>({href:'a.xhtml',title,lines:[
 {index:i*2,anchor:'topic'+i,tag:'h1',text:title},
 {index:i*2+1,tag:'p',text:'一夜春风'}
]}));
const mark:Mark={id:'a',page:0,line:0,start:1,end:3,endLine:1,title:'章',text:'节一夜春',bookId:'book'};
describe('reader',()=>{
 it('locates an indexed paragraph and anchor across split sections',()=>{
  expect(locate(pages,'a.xhtml',3)).toEqual({page:1,line:1});
  expect(locate(pages,'a.xhtml#topic1')).toEqual({page:1,line:0});
  expect(locate(pages,'a.xhtml',5)).toBeUndefined();
 });
 it('handles overlapping highlights and selections spanning paragraphs',()=>{
  expect(splitHighlight('章节',0,[mark])).toEqual([{text:'章',marked:false},{text:'节',marked:true}]);
  const parts=splitHighlight('一夜春风',1,[mark,{...mark,line:1,start:2,end:4}]);
  expect(parts.every(p=>p.marked)).toBe(true);
  expect(parts.map(p=>p.text).join('')).toBe('一夜春风');
 });
 it('moves old highlights by source block even when the chapter order changes',()=>{
  const saved={...mark,legacy:true,origin:{href:'a.xhtml',index:2,last:3}};
  expect(reanchor(saved,[],pages)).toMatchObject({page:1,line:0,endLine:1,title:'乙',legacy:false});
 });
 it('returns navigable full-book matches and ignores blank queries',()=>{
  expect(searchBook(pages,'春风').map(h=>h.page)).toEqual([0,1]);
  expect(searchBook(pages,' ')).toEqual([]);
 });
 it('keeps legacy block offsets and excludes other books',()=>{
  const chapter:ReadingUnit={kind:'chapter',id:'c',bookId:'book',sourceHref:'b',startBlock:3,endBlock:9,title:'第一章',text:'正文',paragraphCount:2};
  const item:ReadingUnit={...chapter,kind:'paragraph',id:'p',startBlock:7};
  const old=legacyPages([chapter,item,{...item,bookId:'other'}],'book');
  expect(old[0].lines.map(l=>l.index)).toEqual([7]);
 });
});
