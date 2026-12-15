import type {Review} from './db';
import type {Book} from './types';
import type {ReadingUnit} from './fragments';
export function saveDownload(fileName:string,content:string,mime:string){
 const url=URL.createObjectURL(new Blob([content],{type:mime}));
 const a=document.createElement('a');a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function reviewMarkdown(reviews:Review[],units:ReadingUnit[],books:Book[]):string{
 const lookup=new Map(units.map(u=>[u.id,u]));const titles=new Map(books.map(b=>[b.id,b]));
 return '# LitReels · 我的书评\n\n'+[...reviews].sort((a,b)=>b.createdAt-a.createdAt).map(r=>{
  const u=lookup.get(r.unitId);const book=u&&titles.get(u.bookId);
  return `## ${book?.title||'已删除的书籍'} — ${u?.title||'片段'}\n\n- 作者：${book?.author||'未知'}\n- 写于：${new Date(r.createdAt).toLocaleString('zh-CN')}\n- 原文位置：${u?`${u.sourceHref} #${u.startBlock}`:'不可用'}\n\n${r.quote?'> '+r.quote.replaceAll('\n','\n> ')+'\n\n':''}${r.body}\n`;
 }).join('\n---\n\n');
}
