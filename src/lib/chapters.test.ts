import {describe,expect,it} from 'vitest';
import {chaptersForBook,segmentBook,findEchoes} from './fragments';

const sections=['z.xhtml','a.xhtml','part10.xhtml','part2.xhtml'].map(href=>({
 href,blocks:['起点','这是一段足够长的文字，讲的是故乡的夜晚。','终点','晚风吹过小镇，河流从这里通向海洋。'].map((text,index)=>({
  text,index,tag:index%2?'p':'h1',html:text,className:''
 }))
}));
const {chapters,fragments}=segmentBook({title:'测试',author:'佚名',nav:[],sections},'book');

describe('chapter navigation',()=>{
 it('preserves spine and in-file order after storage reorders IDs',()=>{
  const stored=[...chapters].reverse();
  stored.push({...chapters[0],bookId:'other'});
  expect(chaptersForBook(stored,'book')).toEqual(chapters);
  expect(chapters.map(c=>c.sourceHref)).toEqual(sections.flatMap(s=>[s.href,s.href]));
 });
 it('sorts legacy file and block numbers naturally',()=>{
  const legacy=chapters.map(c=>({...c,chapterOrder:undefined})).reverse();
  expect(chaptersForBook(legacy,'book').map(c=>c.sourceHref)).toEqual(
   ['a','part2','part10','z'].flatMap(name=>Array(2).fill(name+'.xhtml')));
  expect(chaptersForBook(legacy,'book')[0].startBlock).toBe(1);
 });
 it('supports short echo searches and excludes the starting passage',()=>{
  const hits=findEchoes('夜',fragments,fragments[0].id);
  expect(hits.length).toBeGreaterThan(0);
  expect(hits.every(u=>u.id!==fragments[0].id&&u.text.includes('夜'))).toBe(true);
 });
});
