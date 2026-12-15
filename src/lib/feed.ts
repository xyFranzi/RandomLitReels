import type {ReadingUnit} from './fragments';
import type {FeedPost} from './db';
export const REFRESH_SIZE=10;
export const modes={
 balanced:['均衡穿插','每轮每本书各抽一段，顺序随机。'],
 gentle:['自然穿插','长书稍多一些，尽量不连续出现同一本书。'],
 pure:['按片段随机','所有候选片段等概率，长书出现更多，也可能连续出现。']
} as const;
export type RandomStyle=keyof typeof modes;

// A heading or repeated refrain can have several source locations in the same EPUB.
export function distinctFragments(items:ReadingUnit[]){
 const seen=new Map<string,Set<string>>();
 return items.filter(u=>{
  let texts=seen.get(u.bookId);
  if(!texts){texts=new Set();seen.set(u.bookId,texts);}
  const key=u.text.replace(/\s+/g,' ').trim();
  if(texts.has(key))return false;
  texts.add(key);
  return true;
 });
}

function randomIndex(bound:number){
 // Reject the incomplete final interval rather than biasing the first choices.
 const limit=2**32-(2**32%bound);
 const sample=new Uint32Array(1);
 do{crypto.getRandomValues(sample);}while(sample[0]>=limit);
 return sample[0]%bound;
}

type Deck={id:string;size:number;rounds:Map<number,ReadingUnit[]>;used:number};
export function drawBatch(items:ReadingUnit[],history:FeedPost[],count:number,style:RandomStyle,
 options:{older?:boolean;priority?:string}={}):ReadingUnit[]{
 if(!items.length||count<=0)return [];
 const byId=new Map(items.map(u=>[u.id,u]));
 // Display timestamps run backwards for infinite scroll. Use the actual draw clock for recency.
 const draws=history.filter(p=>byId.has(p.unitId)).sort((a,b)=>(b.drawnAt??b.createdAt)-(a.drawnAt??a.createdAt));
 const seen=new Map<string,number>(),last=new Map<string,number>();
 const bookDraws=new Map<string,number>();
 for(const p of draws){
  const book=byId.get(p.unitId)!.bookId;
  if(!last.has(p.unitId))last.set(p.unitId,bookDraws.get(book)??0);
  bookDraws.set(book,(bookDraws.get(book)??0)+1);
  seen.set(p.unitId,(seen.get(p.unitId)??0)+1);
 }
 const decks=new Map<string,Deck>();
 for(const u of items){
  let deck=decks.get(u.bookId);
  if(!deck){deck={id:u.bookId,size:0,rounds:new Map(),used:0};decks.set(u.bookId,deck);}
  const n=seen.get(u.id)??0;
  if(!deck.rounds.has(n))deck.rounds.set(n,[]);
  deck.rounds.get(n)!.push(u);
  deck.size++;
 }
 // Complete a partially drawn round even if it straddles a refresh.
 for(const p of draws.slice(0,draws.length%decks.size)){
  decks.get(byId.get(p.unitId)!.bookId)!.used=1;
 }
 const edge=options.older?[...history].reverse().find(p=>byId.has(p.unitId)):history.find(p=>byId.has(p.unitId));
 let previous=edge&&byId.get(edge.unitId)?.bookId;
 const result:ReadingUnit[]=[];
 while(result.length<count&&decks.size){
  let choices=[...decks.values()];
  if(style==='balanced'){
   const least=choices.reduce((n,d)=>Math.min(n,d.used),Infinity);
   choices=choices.filter(d=>d.used===least);
  }
  if(style==='balanced'&&choices.some(d=>d.id!==previous))choices=choices.filter(d=>d.id!==previous);
  const preferred=!result.length&&options.priority?decks.get(options.priority):undefined;
  let deck:Deck;
  if(preferred)deck=preferred;
  else if(style==='balanced')deck=choices[randomIndex(choices.length)];
  else{
   if(style==='pure'){
    const least=choices.reduce((n,d)=>Math.min(n,...d.rounds.keys()),Infinity);
    choices=choices.filter(d=>d.rounds.has(least));
   }
   const weights=choices.map(d=>style==='pure'?d.rounds.get(Math.min(...d.rounds.keys()))!.length:Math.sqrt(d.size)*(d.id===previous?0.12:1));
   const ticket=crypto.getRandomValues(new Uint32Array(1))[0]/2**32*weights.reduce((a,b)=>a+b,0);
   let cumulative=0;
   deck=choices[weights.findIndex(w=>(cumulative+=w)>ticket)];
  }
  const round=Math.min(...deck.rounds.keys());
  const pool=deck.rounds.get(round)!;
  // At a reshuffle, keep the most recent half out of the first picks when possible.
  const cooldown=Math.min(REFRESH_SIZE,Math.floor(deck.size/2));
  let index=randomIndex(pool.length);
  if(style!=='pure'&&round>0&&(last.get(pool[index].id)??Infinity)<cooldown){
   const fresh=pool.filter(u=>(last.get(u.id)??Infinity)>=cooldown);
   if(fresh.length)index=pool.indexOf(fresh[randomIndex(fresh.length)]);
  }
  const picked=pool[index];
  pool[index]=pool[pool.length-1];pool.pop();
  if(!pool.length)deck.rounds.delete(round);
  if(!deck.rounds.size)decks.delete(deck.id);
  result.push(picked);deck.used++;previous=deck.id;
 }
 return result;
}

export function toFeedPosts(units:ReadingUnit[],base=Date.now(),drawnAt=Date.now(),older=false):FeedPost[]{
 return units.map((u,i)=>({id:crypto.randomUUID(),unitId:u.id,createdAt:base+(older?units.length-1-i:i),drawnAt:drawnAt+i}));
}
