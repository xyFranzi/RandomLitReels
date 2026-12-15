import type {Book} from './types';

export const knownAuthor=(value:string)=>!['','未知作者','佚名','匿名','unknown','anonymous'].includes(value.toLowerCase());
export function guessPool(books:Book[]){
 return {
  authors:[...new Set(books.map(b=>b.author.trim()).filter(knownAuthor))],
  titles:[...new Set(books.map(b=>b.title.trim()).filter(Boolean))]
 };
}

export function questionFor(book:Book,pool:ReturnType<typeof guessPool>){
 const author=book.author.trim(),title=book.title.trim();
 if(pool.authors.length>1&&knownAuthor(author)&&pool.authors.includes(author)){
  return {label:'猜作者' as const,answer:author,options:pool.authors};
 }
 if(pool.titles.length>1&&pool.titles.includes(title)){
  return {label:'猜书名' as const,answer:title,options:pool.titles};
 }
 return null;
}

// Draw the alternatives only when the reader asks to play.
export function choicesFor(question:NonNullable<ReturnType<typeof questionFor>>){
 const rest=question.options.filter(option=>option!==question.answer);
 const picks:string[]=[];
 while(rest.length&&picks.length<2)picks.push(...rest.splice(Math.floor(Math.random()*rest.length),1));
 picks.splice(Math.floor(Math.random()*(picks.length+1)),0,question.answer);
 return picks;
}
