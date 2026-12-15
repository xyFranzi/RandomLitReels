import type {Like} from './db';
import type {Mark} from './types';

// Keep the original ranges so old highlights, backups and re-linked books share one source.
export function favoritesOf(likes:Like[],marks:Mark[]){
 const excerpts=marks.filter(m=>m.start!==undefined).map(mark=>({mark,createdAt:mark.createdAt??0}));
 return [...likes,...excerpts].sort((a,b)=>b.createdAt-a.createdAt);
}

export function sameExcerpt(a:Mark,b:Mark){
 return a.start!==undefined&&a.bookId===b.bookId&&a.page===b.page&&a.line===b.line
  &&a.start===b.start&&a.endLine===b.endLine&&a.end===b.end;
}
