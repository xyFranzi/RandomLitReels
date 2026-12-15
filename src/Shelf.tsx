import {useLanguage} from './language';
import {useState} from 'react';
import {ArrowRight,BookOpen,Grid2X2,List,MoreHorizontal,Trash2} from 'lucide-react';
import type {Book,Progress,Exploration} from './lib/types';

export function Cover({book,compact=false}:{book:Book;compact?:boolean}){
 const [failed,setFailed]=useState(false);
 const hue=Array.from(book.id).reduce((n,c)=>n+c.charCodeAt(0),0)%360;
 return !failed&&book.cover&&/^data:image\/(png|jpeg|gif|webp|avif);base64,/.test(book.cover)
  ?<img className="cover" alt="" src={book.cover} onError={()=>setFailed(true)}/>
  :<span className="cover fallback" style={{background:'hsl('+hue+' 18% 36%)'}}><BookOpen size={20}/>{!compact&&book.title.slice(0,20)}</span>;
}
type Props={books:Book[];progress:Map<string,Progress>;open:(id:string)=>void;remove?:(book:Book)=>void;link?:(id:string)=>void};
export function Shelf({books,progress,open,remove,link}:Props){
 const {t,locale,author}=useLanguage();
 const [grid,setGrid]=useState(true);
 const [menu,setMenu]=useState('');
 const [order,setOrder]=useState(remove?'import':'recent');
 const sorted=[...books].sort((a,b)=>order==='recent'?(progress.get(b.id)?.updatedAt??0)-(progress.get(a.id)?.updatedAt??0):order==='author'?a.author.localeCompare(b.author,locale):b.importedAt-a.importedAt);
 return <>
  <div className="shelf-controls">
   <strong>{remove?t("全部藏书"):t("最近阅读")} · {books.length}</strong>
   <select aria-label={t("排序")} value={order} onChange={e=>setOrder(e.target.value)}>
    <option value="recent">{t("最近阅读")}</option><option value="import">{t("最近导入")}</option><option value="author">{t("作者")}</option>
   </select>
   <button aria-label={grid?t("切换列表"):t("切换网格")} onClick={()=>setGrid(!grid)}>{grid?<List/>:<Grid2X2/>}</button>
  </div>
  <div className={grid?'shelf grid':'shelf'}>
   {sorted.map(b=>{
    const p=progress.get(b.id);
    return <article key={b.id}>
     <button className="open-book" onClick={()=>open(b.id)}>
      <Cover book={b}/>
      <span className="book-info"><strong>{b.title}</strong><span>{author(b.author)}</span>
       <small>{p?p.percent+'% · '+p.title:b.chapterCount+t(" 个章节单元")}</small>
       {p&&<progress value={p.percent} max={100}/>}
      </span>
     </button>
     {remove&&<><button className="book-menu" aria-label={t("管理")+b.title} aria-expanded={menu===b.id} onClick={()=>setMenu(menu===b.id?'':b.id)}><MoreHorizontal size={18}/></button>
      {menu===b.id&&<div className="manage-book">
       {!b.original&&<button onClick={()=>link?.(b.id)}>{t("关联 EPUB")}</button>}
       <button onClick={()=>{remove(b);setMenu('');}}><Trash2 size={14}/>{t("删除")}</button>
      </div>}</>}
    </article>;
   })}
  </div>
 </>;
}
export function Resume({book,p,open}:{book:Book;p:Progress;open:()=>void}){
 const {t}=useLanguage();
 return <button className="resume" onClick={open}>
  <Cover book={book}/>
  <span className="book-info"><small>{t("继续上次阅读")}</small><strong>{book.title}</strong><span>{p.title} · {p.percent}%</span><progress value={p.percent} max={100}/><b>{t("继续阅读")} <ArrowRight size={14}/></b></span>
 </button>;
}
export function RecentEchoes({items,open,clear}:{items:Exploration[];open:(text:string,id?:string)=>void;clear?:()=>void}){
 const {t}=useLanguage();
 return <section className="recent-echoes">
  <header><strong>{t("最近探索")}</strong>{clear&&items.length>0&&<button onClick={clear}>{t("清空")}</button>}</header>
  {items.map(x=><button key={x.id} onClick={()=>open(x.seed,x.exclude)}><span>{x.seed}</span><ArrowRight size={15}/></button>)}
  {!items.length&&<p>{t("从一个词或一段文字出发，探索记录会保存在这里。")}</p>}
 </section>;
}
