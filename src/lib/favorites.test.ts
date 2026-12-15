import {describe,expect,it} from 'vitest';
import {favoritesOf,sameExcerpt} from './favorites';
import type {Mark} from './types';

const bookmark:Mark={id:'b',bookId:'book',page:2,line:3,text:'原文',title:'第三章'};
const old={...bookmark,id:'legacy',start:0,endLine:4,end:2};
const recent={...old,id:'recent',line:4,createdAt:20};

describe('reader favorites',()=>{
 it('keeps old highlights, skips bookmarks and interleaves new excerpts with feed likes',()=>{
  const like={unitId:'unit',createdAt:10};
  expect(favoritesOf([like],[bookmark,old,recent])).toEqual([
   {mark:recent,createdAt:20},like,{mark:old,createdAt:0}
  ]);
 });
 it('matches a repeated selection by range, not by text or generated ID',()=>{
  expect(sameExcerpt(old,{...old,id:'new'})).toBe(true);
  expect(sameExcerpt(old,recent)).toBe(false);
  expect(sameExcerpt(old,{...old,bookId:'other'})).toBe(false);
  expect(sameExcerpt(old,{...old,end:3})).toBe(false);
  expect(sameExcerpt(bookmark,bookmark)).toBe(false);
 });
});
