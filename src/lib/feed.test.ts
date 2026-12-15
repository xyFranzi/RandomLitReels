import {describe,it,expect} from 'vitest';
import {drawBatch,distinctFragments,REFRESH_SIZE,toFeedPosts} from './feed';
import type {ReadingUnit} from './fragments';
const unit=(id:string,bookId:string):ReadingUnit=>({id,bookId,kind:'paragraph',sourceHref:'a.xhtml',startBlock:0,endBlock:0,title:'',text:'示例'+id,paragraphCount:1});
describe('feed generation',()=>{
 it('never repeats within a batch when enough content exists',()=>{const pool=Array.from({length:25},(_,i)=>unit('u'+i,'book'+i%3));for(const style of ['balanced','gentle','pure'] as const){const out=drawBatch(pool,[],10,style);expect(new Set(out.map(x=>x.id)).size).toBe(10);}});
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
  const picks=drawBatch(pool,toFeedPosts(pool.slice(0,2)).reverse(),2,'pure');
  expect(picks[0].id).toBe('c');
  expect(['a','b']).toContain(picks[1].id);
  expect(drawBatch(pool,[],10,'balanced')).toHaveLength(3);
 });
 it('returns empty on empty input',()=>expect(drawBatch([],[],10,'balanced')).toEqual([]));
});

describe('random rotation',()=>{
 const book=(id:string,n:number)=>Array.from({length:n},(_,i)=>unit(id+i,id));
 it('rotates through every fragment including history older than 200 posts',()=>{
  const units=book('a',260);
  for(const style of ['balanced','gentle','pure'] as const){
   let history:ReturnType<typeof toFeedPosts>=[];
   for(let i=0;i<26;i++){
    const batch=drawBatch(units,history,10,style,{older:i%2===1});
    history.push(...toFeedPosts(batch,i%2?-i*10:i*10,i*10,i%2===1));
   }
   expect(new Set(history.map(p=>p.unitId)).size).toBe(260);
  }
 });
 it('balances long and short books across multiple partial rounds',()=>{
  const pool=[...book('a',12),...book('b',50),...book('c',100)];
  const history:ReturnType<typeof toFeedPosts>=[];
  const outputs:ReadingUnit[]=[];
  for(let i=0;i<3;i++){
   const picks=drawBatch(pool,history,10,'balanced');
   outputs.push(...picks);
   history.unshift(...toFeedPosts(picks,100*i,100*i).reverse());
  }
  for(const id of ['a','b','c'])expect(outputs.filter(u=>u.bookId===id)).toHaveLength(10);
  expect(outputs.slice(1).every((u,i)=>u.bookId!==outputs[i].bookId)).toBe(true);
 });
 it('uses draw time, not display order, to avoid the most recently appended fragments',()=>{
  const pool=book('a',20);
  const history=[...toFeedPosts(pool.slice(0,10),200,1),...toFeedPosts(pool.slice(10),100,20,true)];
  const picks=drawBatch(pool,history,10,'balanced',{older:true});
  expect(picks.every(u=>pool.indexOf(u)<10)).toBe(true);
  expect(history.at(-1)!.createdAt).toBe(100);
 });
 it('rotates two books even at the boundary with older posts',()=>{
  const pool=[...book('a',12),...book('b',12)];
  const history=toFeedPosts([pool[0],pool[12]],200).reverse();
  expect(drawBatch(pool,history,4,'balanced',{older:true})[0].bookId).toBe('b');
  expect(drawBatch(pool,history,4,'balanced')[0].bookId).toBe('a');
 });
 it('includes an imported book without duplicating paragraphs in the same book',()=>{
  const input=[...book('a',15),{...unit('copy','a'),text:' 示例a0 '},{...unit('new','b'),text:'示例a0'}];
  const pool=distinctFragments(input);
  expect(pool).toHaveLength(16);
  expect(drawBatch(pool,[],10,'balanced',{priority:'b'})[0].id).toBe('new');
 });
});
