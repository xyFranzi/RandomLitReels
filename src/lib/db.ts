import Dexie,{type Table} from 'dexie';
import type {Book} from './types';
import type {ReadingUnit} from './fragments';

export interface FeedPost {id:string;unitId:string;createdAt:number}
export interface Review {id:string;unitId:string;body:string;createdAt:number;updatedAt:number}
export interface Like {unitId:string;createdAt:number}

class LitReelsDb extends Dexie {
 books!:Table<Book,string>;fragments!:Table<ReadingUnit,string>;chapters!:Table<ReadingUnit,string>;
 posts!:Table<FeedPost,string>;likes!:Table<Like,string>;reviews!:Table<Review,string>;
 constructor(){super('litreels-local-v1');this.version(1).stores({
  books:'id,importedAt',fragments:'id,bookId,[bookId+sourceHref]',chapters:'id,bookId',
  posts:'id,createdAt,unitId',likes:'unitId',reviews:'id,unitId,createdAt'
 });}
}
export const db=new LitReelsDb();
export async function saveBook(book:Book,fragments:ReadingUnit[],chapters:ReadingUnit[]){
 await db.transaction('rw',db.books,db.fragments,db.chapters,async()=>{
  await db.books.put(book);await db.fragments.where('bookId').equals(book.id).delete();
  await db.chapters.where('bookId').equals(book.id).delete();
  await db.fragments.bulkPut(fragments);await db.chapters.bulkPut(chapters);
 });
}
export async function removeBook(id:string){await db.transaction('rw',[db.books,db.fragments,db.chapters,db.posts,db.likes,db.reviews],async()=>{
 const ids=(await db.fragments.where('bookId').equals(id).primaryKeys()) as string[];
 const chapterIds=(await db.chapters.where('bookId').equals(id).primaryKeys()) as string[];
 const allIds=[...ids,...chapterIds];
 await db.fragments.where('bookId').equals(id).delete();await db.chapters.where('bookId').equals(id).delete();
 await db.posts.where('unitId').anyOf(ids).delete();
 await db.likes.bulkDelete(allIds);
 await db.reviews.where('unitId').anyOf(allIds).delete();
 await db.books.delete(id);
 });}
export async function backup(){return {app:'LitReels',version:1,createdAt:new Date().toISOString(),books:await db.books.toArray(),fragments:await db.fragments.toArray(),chapters:await db.chapters.toArray(),posts:await db.posts.toArray(),likes:await db.likes.toArray(),reviews:await db.reviews.toArray()};}
export async function restore(data:unknown){
 if(!data||typeof data!=='object')throw new Error('不是有效的 LitReels 备份');
 const d=data as Record<string,unknown>;
 if(d.app!=='LitReels'||d.version!==1||!['books','fragments','chapters','posts','likes','reviews'].every(k=>Array.isArray(d[k])))throw new Error('备份版本或内容不正确');
 await db.transaction('rw',[db.books,db.fragments,db.chapters,db.posts,db.likes,db.reviews],async()=>{
  await Promise.all([db.books.clear(),db.fragments.clear(),db.chapters.clear(),db.posts.clear(),db.likes.clear(),db.reviews.clear()]);
  await db.books.bulkPut(d.books as Book[]);await db.fragments.bulkPut(d.fragments as ReadingUnit[]);
  await db.chapters.bulkPut(d.chapters as ReadingUnit[]);await db.posts.bulkPut(d.posts as FeedPost[]);
  await db.likes.bulkPut(d.likes as Like[]);await db.reviews.bulkPut(d.reviews as Review[]);
 });
}
