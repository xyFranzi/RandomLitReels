import type {ReadingUnit} from './fragments';
import type {FeedPost} from './db';
export const REFRESH_SIZE=10;
export type RandomStyle='balanced'|'pure';
/** Picks unique posts whenever possible, with per-book balance optional. */
export function drawBatch(items:ReadingUnit[],history:FeedPost[],count:number,style:RandomStyle):ReadingUnit[]{
 if(!items.length)return [];
 const recent=new Set(history.slice(0,200).map(p=>p.unitId));
 let pool=items.filter(u=>!recent.has(u.id));
 // Fill short batches with the least recently shown fragments first.
 if(pool.length<count){
  const missing=count-pool.length;
  const rank=new Map([...recent].map((id,i)=>[id,i]));
  pool.push(...items.filter(u=>recent.has(u.id)).sort((a,b)=>rank.get(b.id)!-rank.get(a.id)!).slice(0,missing));
 }
 const result:ReadingUnit[]=[];let previous=history[0]&&items.find(x=>x.id===history[0].unitId)?.bookId;
 for(let i=0;i<count&&pool.length;i++){
  let choices=pool;
  if(style==='balanced'){
   const grouped=[...new Set(pool.map(u=>u.bookId))];
   const alternatives=grouped.filter(b=>b!==previous);
   const chosen=(alternatives.length?alternatives:grouped)[Math.floor(Math.random()*(alternatives.length?alternatives:grouped).length)];
   choices=pool.filter(x=>x.bookId===chosen);
  }
  const picked=choices[Math.floor(Math.random()*choices.length)];result.push(picked);previous=picked.bookId;
  pool=pool.filter(x=>x.id!==picked.id);
 }
 return result;
}
export function toFeedPosts(units:ReadingUnit[],base=Date.now()):FeedPost[]{return units.map((u,i)=>({id:crypto.randomUUID(),unitId:u.id,createdAt:base+i}));}
