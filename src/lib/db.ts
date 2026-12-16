import type {Translate} from '../messages';
import Dexie,{type Table} from 'dexie';
import type {Book,Progress,Mark,Exploration} from './types';
import type {ReadingUnit} from './fragments';

export interface FeedPost {id:string;unitId:string;createdAt:number;drawnAt?:number}
export interface Review {quote?:string;id:string;unitId:string;body:string;createdAt:number;updatedAt:number}
export interface Like {unitId:string;createdAt:number}

class RandomLitFeedDb extends Dexie {
 books!:Table<Book,string>;fragments!:Table<ReadingUnit,string>;chapters!:Table<ReadingUnit,string>;
 posts!:Table<FeedPost,string>;likes!:Table<Like,string>;reviews!:Table<Review,string>;
 originals!:Table<{id:string;file:Blob},string>;
 progress!:Table<Progress,string>;
 marks!:Table<Mark,string>;
 explorations!:Table<Exploration,string>;
 constructor(){super('litreels-local-v1');this.version(1).stores({
  books:'id,importedAt',fragments:'id,bookId,[bookId+sourceHref]',chapters:'id,bookId',
  posts:'id,createdAt,unitId',likes:'unitId',reviews:'id,unitId,createdAt'
 });
 this.version(2).stores({originals:'id',progress:'bookId,updatedAt',marks:'id,bookId',explorations:'id,updatedAt,bookId'});
 }
}
export const db=new RandomLitFeedDb();
export async function saveBook(book:Book,fragments:ReadingUnit[],chapters:ReadingUnit[],file:File){
 await db.transaction('rw',[db.books,db.fragments,db.chapters,db.originals],async()=>{
  await db.originals.put({id:book.id,file});
  await db.books.put(book);await db.fragments.where('bookId').equals(book.id).delete();
  await db.chapters.where('bookId').equals(book.id).delete();
  await db.fragments.bulkPut(fragments);await db.chapters.bulkPut(chapters);
 });
}
export async function removeBook(id:string){await db.transaction('rw',db.tables,async()=>{
 const ids=(await db.fragments.where('bookId').equals(id).primaryKeys()) as string[];
 const chapterIds=(await db.chapters.where('bookId').equals(id).primaryKeys()) as string[];
 const allIds=[...ids,...chapterIds];
 await db.fragments.where('bookId').equals(id).delete();await db.chapters.where('bookId').equals(id).delete();
 await db.posts.where('unitId').anyOf(ids).delete();
 await db.likes.bulkDelete(allIds);
 await db.reviews.where('unitId').anyOf(allIds).delete();
 await db.originals.delete(id);
 await db.progress.delete(id);
 await db.marks.where('bookId').equals(id).delete();
 await db.explorations.where('bookId').equals(id).delete();
 await db.books.delete(id);
 });}
function encode(file:Blob){
 return new Promise<string>((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(file);
 });
}
export async function backup(){
 const data:Record<string,unknown>={app:'RandomLitFeed',version:2,createdAt:Date.now()};
 await db.transaction('r',db.tables,async()=>{
  for(const table of db.tables)data[table.name]=await table.toArray();
 });
 const originals=data.originals as {id:string;file:Blob}[];
 data.originals=await Promise.all(originals.map(async row=>({id:row.id,file:await encode(row.file)})));
 return data;
}
export async function restore(data:unknown,t:Translate=key=>key){
 if(!data||typeof data!=='object')throw new Error(t('不是有效的「断章取义」备份'));
 const d=data as Record<string,unknown>;
 const required=d.version===1?['books','fragments','chapters','posts','likes','reviews']:db.tables.map(t=>t.name);
 if((d.app!=='RandomLitFeed'&&d.app!=='RandomLitReels'&&d.app!=='LitReels')||(d.version!==1&&d.version!==2)||!required.every(k=>Array.isArray(d[k])))throw new Error(t('备份版本或内容不正确'));
 const files=d.version===1?[]:(d.originals as {id:string;file:string}[]).map(row=>({
  id:row.id,file:new Blob([Uint8Array.from(atob(row.file),c=>c.charCodeAt(0))],{type:'application/epub+zip'})
 }));
 await db.transaction('rw',db.tables,async()=>{
  for(const table of db.tables){
   await table.clear();
   if(required.includes(table.name))await table.bulkPut(table.name==='originals'?files:d[table.name] as unknown[]);
  }
 });
}
export async function rememberEcho(seed:string,exclude?:string,bookId?:string){
 return db.transaction('rw',db.explorations,async()=>{
  const all=await db.explorations.orderBy('updatedAt').reverse().toArray();
  const old=all.find(x=>x.seed===seed&&x.exclude===exclude);
  const item={id:old?.id??crypto.randomUUID(),seed,exclude,bookId,updatedAt:Date.now()};
  await db.explorations.put(item);
  const next=[item,...all.filter(x=>x.id!==item.id)];
  await db.explorations.bulkDelete(next.slice(30).map(x=>x.id));
  return next.slice(0,30);
 });
}
