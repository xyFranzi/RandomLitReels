import {useLanguage} from './language';
import {ArrowLeft,ArrowRight,Compass,Eye,Heart,MessageCircle,Shuffle} from 'lucide-react';
import type {ReadingUnit} from './lib/fragments';
import type {Book} from './lib/types';

type Props={
 chapter:ReadingUnit;
 book?:Book;
 ordered:ReadingUnit[];
 hidden:boolean;
 liked:boolean;
 count:number;
 canShuffle:boolean;
 reveal:()=>void;
 navigate:(unit:ReadingUnit)=>void;
 read:(paragraph:number)=>void;
 shuffle:()=>void;
 like:()=>void;
 review:()=>void;
 echo:()=>void;
 select:()=>void;
};

export function ChapterView({chapter,book,ordered,hidden,liked,count,canShuffle,reveal,navigate,read,shuffle,like,review,echo,select}:Props){
 const {t,author}=useLanguage();
 const index=ordered.findIndex(c=>c.id===chapter.id);
 const previous=ordered[index-1],next=ordered[index+1];
 return <article className="chapter-page">
  <header className="chapter-intro">
   <h2>{hidden?t("一段尚未署名的文字"):chapter.title}</h2>
   {hidden?<button className="outline" onClick={reveal}><Eye size={16}/>{t("揭晓来源")}</button>:
    <p>{author(book?.author)} · 《{book?.title}》</p>}
  </header>
  <div className="chapter-body" onMouseUp={select} onTouchEnd={select}>
   {chapter.text.split('\n\n').map((p,i)=><p key={i}>{p}</p>)}
  </div>
  <div className="chapter-actions post-actions">
   <button className={liked?'liked':''} aria-pressed={liked} onClick={like}><Heart size={18} fill={liked?'currentColor':'none'}/>{liked?t("已喜欢"):t("喜欢")}</button>
   <button onClick={review}><MessageCircle size={18}/>{t("书评")} {count||''}</button>
   <button onClick={echo}><Compass size={18}/>{t("回声")}</button>
  </div>
  <nav className="chapter-pager" aria-label={t("章节导航")}>
   <button className="outline" disabled={!previous} onClick={()=>navigate(previous)}><ArrowLeft size={16}/>{t("上一章")}</button>
   <span aria-live="polite">{index+1} / {ordered.length}</span>
   <button className="outline" disabled={!next} onClick={()=>navigate(next)}>{t("下一章")}<ArrowRight size={16}/></button>
  </nav>
  <div className="chapter-bottom">
   <button className="pill primary" disabled={!canShuffle} onClick={shuffle}><Shuffle size={17}/>{t("随机换一篇")}</button>
   <button className="outline" onClick={()=>{
    const paragraphs=Array.from(document.querySelectorAll('.chapter-body p'));
    const index=paragraphs.findIndex(p=>p.getBoundingClientRect().bottom>65);
    read(index<0?paragraphs.length-1:index);
   }}>{t("继续读这本书")} <ArrowRight size={16}/></button>
  </div>
 </article>;
}
