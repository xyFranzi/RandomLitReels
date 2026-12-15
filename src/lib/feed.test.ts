import {describe,it,expect} from 'vitest';
import {drawBatch,REFRESH_SIZE,toFeedPosts} from './feed';
import type {ReadingUnit} from './fragments';
const unit=(id:string,bookId:string):ReadingUnit=>({id,bookId,kind:'paragraph',sourceHref:'a.xhtml',startBlock:0,endBlock:0,title:'',text:'示例',paragraphCount:1});
describe('feed generation',()=>{
 it('never repeats within a batch when enough content exists',()=>{const pool=Array.from({length:25},(_,i)=>unit('u'+i,'book'+i%3));for(const style of ['balanced','pure'] as const){const out=drawBatch(pool,[],10,style);expect(new Set(out.map(x=>x.id)).size).toBe(10);}});
 it('adds ten above the existing posts without reordering them',()=>{
  const pool=Array.from({length:24},(_,i)=>unit('u'+i,'book'+i%3));
  const history=toFeedPosts(pool.slice(0,10),100).reverse();
  const next=drawBatch(pool,history,REFRESH_SIZE,'balanced');
  expect(next).toHaveLength(10);
  expect(next.every(u=>!history.some(p=>p.unitId===u.id))).toBe(true);
  const feed=[...history,...toFeedPosts(next,120)].sort((a,b)=>b.createdAt-a.createdAt);
  expect(feed.slice(10)).toEqual(history);
 });
 it('keeps unseen fragments even when the pool is small',()=>{
  const pool=[unit('a','1'),unit('b','1'),unit('c','1')];
  expect(drawBatch(pool,toFeedPosts(pool.slice(0,2)),2,'pure').map(u=>u.id).sort()).toEqual(['b','c']);
  expect(drawBatch(pool,[],10,'balanced')).toHaveLength(3);
 });
 it('returns empty on empty input',()=>expect(drawBatch([],[],10,'balanced')).toEqual([]));
});
