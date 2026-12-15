import {useState} from 'react';
import {BookPlus,Feather,MailOpen,Upload,X} from 'lucide-react';

type ImportProps={busy:boolean;pick:()=>void};
export function FirstBook({busy,pick,drop,anonymous}:ImportProps&{drop:(files:File[])=>void;anonymous:boolean}){
 const [dragging,setDragging]=useState(false);
 return <section className="first-book">
  <div className="letter-preview" aria-hidden="true">
   <div><Feather size={24}/><i/><i/><i/><MailOpen size={19}/></div>
  </div>
  <h2>{anonymous?'先读一段，再看是谁写的。':'从自己的书架，抽一段文字。'}</h2>
  <p>导入一本书就能开始。选几位不同作者的作品，还可以凭文风猜作者。</p>
  <button className="import-drop" data-dragging={dragging} disabled={busy} onClick={pick}
   onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)}
   onDrop={e=>{e.preventDefault();setDragging(false);if(!busy)drop(Array.from(e.dataTransfer.files));}}>
   <span><Upload size={18}/>{busy?'正在导入…':dragging?'松开即可导入':'导入 EPUB'}</span>
   <small><span className="drop-tip">也可以把文件拖到这里 · </span>支持多选</small>
  </button>
  <small>仅支持无 DRM 的 EPUB，书籍只保存在本机。</small>
 </section>;
}

export function MoreBooks({busy,pick,authors,anonymous}:ImportProps&{authors:number;anonymous:boolean}){
 const [dismissed,setDismissed]=useState(()=>localStorage.getItem('lr-hide-import-tip')==='1');
 if(dismissed||authors>=2)return null;
 return <aside className="more-books">
  <BookPlus size={19}/>
  <div><strong>{anonymous?'想试试猜作者？':'让不同的作者交替出现'}</strong>
   <p>{authors===1?'再导入一位不同作者的作品，':'导入两位不同作者的作品，'}{anonymous?'读完就能猜猜是谁写的。':'开启匿名阅读后就能猜作者。'}</p>
   <button disabled={busy} onClick={pick}>导入更多书籍 →</button>
  </div>
  <button aria-label="关闭导入提示" onClick={()=>{localStorage.setItem('lr-hide-import-tip','1');setDismissed(true);}}><X size={16}/></button>
 </aside>;
}
