import {describe,expect,it} from 'vitest';
import JSZip from 'jszip';
import {groupNotes,notesForBook,notesMarkdown,notesZip} from './export';
import type {ReadingUnit} from './fragments';

const book={id:'b',title:'雪 / 夜',author:'林',fileName:'b.epub',importedAt:1,fragmentCount:1,chapterCount:1};
const unit:ReadingUnit={id:'u',bookId:'b',kind:'paragraph',title:'初雪',sourceHref:'1.xhtml',startBlock:1,endBlock:2,paragraphCount:2,text:'第一段\r\n第二段'};
const review={id:'r',unitId:'u',createdAt:100,updatedAt:101,body:'**想法**'};
const units=new Map([['u',unit]]),books=new Map([['b',book]]);

describe('portable reading notes',()=>{
 it('limits reviews, chapter likes and selected passages to one book ID',()=>{
  const index=new Map(units);
  index.set('chapter',{...unit,id:'chapter',kind:'chapter'});
  index.set('other',{...unit,id:'other',bookId:'other-book'});
  const chapter={unitId:'chapter',createdAt:2};
  const excerpt={mark:{bookId:'b',page:0,line:0,start:0,id:'m',title:'一',text:'句子'},createdAt:3};
  const result=notesForBook('b',[review,{...review,unitId:'other'}],
   [chapter,excerpt,{unitId:'other',createdAt:4},{...excerpt,mark:{...excerpt.mark,bookId:'other-book'}}],index);
  expect(result).toEqual({reviews:[review],favorites:[chapter,excerpt]});
 });
 it('includes context for unquoted reviews and preserves explicit multiline selections',()=>{
  const md=notesMarkdown(groupNotes([review,{...review,quote:'1. 片段\n# 标题'}],[],units,books));
  expect(md).toContain('## 雪 / 夜\n\n作者：林');
  expect(md).toContain('> 第一段  \n> 第二段\n\n**想法**');
  expect(md).toContain('> 1\\. 片段  \n> \\# 标题');
 });
 it('keeps favorite excerpts, feed likes and reviews together in chronological order, newest first',()=>{
  const mark={id:'m',bookId:'b',page:0,line:1,start:0,title:'初雪',text:'喜欢的句子'};
  const md=notesMarkdown(groupNotes([review],[{mark,createdAt:0},{unitId:'u',createdAt:200}],units,books));
  expect(md.indexOf('### 喜欢')).toBeLessThan(md.indexOf('### 书评'));
  expect(md.trim().endsWith('> 喜欢的句子')).toBe(true);
  expect(md).not.toContain('1970/1/1 00:00:00\n- 原文位置：第');
 });
 it('round-trips UTF-8 files without losing duplicate titles or creating paths',async()=>{
  const [g]=groupNotes([review],[],units,books);
  const blob=await notesZip([g,g,{...g,title:'CON'}]);
  const zip=await JSZip.loadAsync(await blob.arrayBuffer());
  expect(Object.keys(zip.files)).toEqual(['雪 夜.md','雪 夜 (2).md','书摘 CON.md']);
  expect(await zip.file('雪 夜 (2).md')!.async('string')).toContain('# 雪 / 夜\n\n作者：林\n\n## 书评 · 初雪');
 });
});
