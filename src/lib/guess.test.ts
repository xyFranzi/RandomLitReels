import {describe,expect,it} from 'vitest';
import {choicesFor,guessPool,questionFor} from './guess';
import type {Book} from './types';

const book=(title:string,author:string):Book=>({id:title,title,author,fileName:'',importedAt:0,chapterCount:1,fragmentCount:1});
const first=book('故乡','鲁迅');
describe('anonymous reading',()=>{
 it('offers only real, distinct authors and includes the correct answer',()=>{
  const pool=guessPool([first,book('呐喊','鲁迅'),book('边城','沈从文'),book('春','朱自清'),book('诗','未知作者'),book('茶馆','老舍')]);
  const question=questionFor(first,pool)!;
  expect(question.label).toBe('猜作者');
  const choices=choicesFor(question);
  expect(choices).toContain(first.author);
  expect(choices).not.toContain('未知作者');
  expect(new Set(choices).size).toBe(3);
 });
 it('uses titles for one author or missing metadata, and never invents options',()=>{
  const second=book('呐喊','鲁迅');
  const missing=book('无题','未知作者');
  expect(questionFor(first,guessPool([first,second]))?.label).toBe('猜书名');
  expect(questionFor(missing,guessPool([first,missing,book('春','朱自清')]))?.label).toBe('猜书名');
  expect(questionFor(first,guessPool([first]))).toBeNull();
 });
});
