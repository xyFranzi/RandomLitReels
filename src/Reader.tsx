import {LanguageSwitch,useLanguage} from './language';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Bookmark,BookMarked,Compass,Heart,List,MessageCircle,Search,Trash2,X} from 'lucide-react';
import {sameExcerpt} from './lib/favorites';
import {db} from './lib/db';
import {parseEpub} from './lib/epub';
import {legacyPages,reanchor,locate,searchBook,splitHighlight} from './lib/reader';
import type {Book,Page,Place,Progress,Mark} from './lib/types';
import type {ReadingUnit} from './lib/fragments';

export type ReaderTarget={id:string;unit?:string;markId?:string};
type Props={
 book:Book;units:ReadingUnit[];target:ReaderTarget;initial?:Progress;
 update:(p:Progress)=>void;echo:(seed:string,id?:string)=>void;
 review:(unit:ReadingUnit,quote:string,body:string)=>Promise<void>;
 themes:React.ReactNode;relink:()=>void;
};
type Panel='目录'|'全书搜索'|'书签与喜欢'|'排版'|'写书评';
const defaults={font:'"Noto Serif SC", "Songti SC", SimSun, serif',size:18,height:2,width:620};
function preferences(){
 try{
  const saved={...defaults,...JSON.parse(localStorage.getItem('lr-layout')||'{}')} as typeof defaults;
  return {...saved,width:Math.min(defaults.width,saved.width)};
 }
 catch{return defaults;}
}
export function Reader(props:Props){
 const {t,english}=useLanguage();
 const {book,units}=props;
 const [start,setStart]=useState(props.initial);
 const [pages,setPages]=useState<Page[]>();
 const [error,setError]=useState('');
 const [original,setOriginal]=useState(false);
 const [marks,setMarks]=useState<Mark[]>([]);
 useEffect(()=>{
  let active=true;
  async function load(){
   const [raw,notes]=await Promise.all([db.originals.get(book.id),db.marks.where('bookId').equals(book.id).toArray()]);
   const data=raw?(await parseEpub(new File([raw.file],book.fileName),true,t)).pages:legacyPages(units,book.id);
   if(!data?.length)throw Error(t("未找到可读正文"));
   if(!active)return;
   if(raw&&(props.initial?.legacy||notes.some(n=>n.legacy))){
    const old=legacyPages(units,book.id);
    if(props.initial)setStart(reanchor(props.initial,old,data));
    const migrated=notes.map(n=>reanchor(n,old,data));
    await db.marks.bulkPut(migrated);setMarks(migrated);
   }else setMarks(notes);
   if(active){setOriginal(!!raw);setPages(data);}
  }
  load().catch(e=>{if(active)setError(String(e));});
  return ()=>{active=false;};
 },[book,units]);
 if(!pages)return <main className="timeline empty"><p>{error||t("正在打开《")+book.title+(english?'”…':'》…')}</p><button className="outline" onClick={()=>history.back()}>{t("返回")}</button>{error&&<button className="outline" onClick={props.relink}>{t("重新关联 EPUB")}</button>}</main>;
 return <Reading {...props} initial={start} pages={pages} original={original} marks={marks} setMarks={setMarks}/>;
}

function Reading({book,units,target,initial,update,echo,review,themes,relink,pages,original,marks,setMarks}:Props&{
 pages:Page[];original:boolean;marks:Mark[];setMarks:(m:Mark[])=>void
}){
 const {t}=useLanguage();
 const local=useMemo(()=>units.filter(u=>u.bookId===book.id),[units,book.id]);
 const [place,setPlace]=useState<Place & {start?:number}>(()=>{
  const unit=local.find(u=>u.id===target.unit);
  const excerpt=target.markId&&marks.find(m=>m.id===target.markId);
  if(excerpt&&pages[excerpt.page]?.lines[excerpt.line])return excerpt;
  const from=unit&&locate(pages,unit.sourceHref,unit.startBlock);
  return from??(initial&&pages[initial.page]?.lines[initial.line]?initial:{page:0,line:0});
 });
 const [style,setStyle]=useState(preferences);
 const [panel,setPanel]=useState<Panel|null>(null);
 const [query,setQuery]=useState('');
 const [choice,setChoice]=useState<Mark|null>(null);
 const [note,setNote]=useState('');
 const [message,setMessage]=useState('');
 const [current,setCurrent]=useState<Progress>();
 const scroller=useRef<HTMLDivElement>(null);
 const article=useRef<HTMLElement>(null);
 const page=pages[place.page];
 const tocActive=useRef<HTMLButtonElement>(null);
 useLayoutEffect(()=>{
  if(!panel||panel==='目录')tocActive.current?.scrollIntoView({block:'center',behavior:'instant'});
 },[panel,place.page]);
 const highlights=useMemo(()=>marks.filter(m=>m.page===place.page&&m.start!==undefined),[marks,place.page]);
 const hits=useMemo(()=>searchBook(pages,query),[pages,query]);
 const offsets=useMemo(()=>{let n=0;return [...pages.map(p=>{const start=n;n+=p.lines.length;return start;}),n];},[pages]);
 const active=current?.page===place.page?current:place;
 const bookmark=marks.find(m=>m.start===undefined&&m.page===active.page&&m.line===active.line);
 const go=(next:Place)=>{
  if(!pages[next.page]?.lines[next.line])return;
  setChoice(null);setPanel(null);setPlace({...next});window.getSelection()?.removeAllRanges();
 };
 const toggle=(name:Panel)=>{
  setChoice(null);
  if(name==='目录'&&window.matchMedia('(min-width:911px)').matches){
   setPanel(null);
   tocActive.current?.scrollIntoView({block:'center'});
   return;
  }
  setPanel(v=>v===name?null:name);
 };
 useEffect(()=>{
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setPanel(null);setChoice(null);}};
  document.addEventListener('keydown',close);
  return ()=>document.removeEventListener('keydown',close);
 },[]);
 useEffect(()=>{if(message){const t=setTimeout(()=>setMessage(''),3000);return()=>clearTimeout(t);}},[message]);
 useLayoutEffect(()=>{
  const box=scroller.current!,body=article.current!;
  const lines=body.children;
  const line=lines[place.line] as HTMLElement;
  const align=()=>{
   box.scrollTop=line.offsetTop+(place.fraction||0)*line.offsetHeight;
   if(place.start===undefined)return;
   let offset=0;
   for(const node of line.childNodes){
    if(offset===place.start&&node instanceof HTMLElement&&node.tagName==='MARK'){
     const y=node.getBoundingClientRect().top-box.getBoundingClientRect().top;
     if(y>box.clientHeight/2)box.scrollTop+=y-box.clientHeight/3;
     break;
    }
    offset+=node.textContent?.length??0;
   }
  };
  align();
  let timer=0;
  let latest:Progress;
  let dirty=false;
  const save=()=>{
   clearTimeout(timer);
   if(dirty){dirty=false;update(latest);void db.progress.put(latest).catch(()=>setMessage(t("进度保存失败，请检查存储空间")));}
  };
  const measure=()=>{
   let lo=0,hi=lines.length;
   while(lo+1<hi){
    const mid=(lo+hi)>>1;
    if((lines[mid] as HTMLElement).offsetTop<=box.scrollTop+2)lo=mid;else hi=mid;
   }
   const el=lines[lo] as HTMLElement;
   const fraction=Math.max(0,Math.min(1,(box.scrollTop-el.offsetTop)/Math.max(1,el.offsetHeight)));
   const end=box.scrollTop+box.clientHeight>=box.scrollHeight-3;
   const percent=end&&place.page===pages.length-1?100:Math.min(99,Math.floor(100*(offsets[place.page]+lo+fraction)/offsets[pages.length]));
   dirty=true;
   latest={legacy:!original,origin:original?undefined:{href:page.href,index:page.lines[lo].index},bookId:book.id,page:place.page,line:lo,fraction,percent,title:page.title,updatedAt:Date.now()};
   setCurrent(latest);clearTimeout(timer);timer=window.setTimeout(save,350);
  };
  measure();
  const resize=()=>{
   const el=lines[latest.line] as HTMLElement;
   box.scrollTop=el.offsetTop+(latest.fraction??0)*el.offsetHeight;
   measure();
  };
  window.addEventListener('resize',resize);
  box.addEventListener('scroll',measure);
  window.addEventListener('pagehide',save);
  return ()=>{window.removeEventListener('resize',resize);box.removeEventListener('scroll',measure);window.removeEventListener('pagehide',save);save();};
 },[place,style,book.id,offsets,page,pages,update]);
 const format=(values:Partial<typeof defaults>)=>{
  const next={...style,...values};setPlace({...active});setStyle(next);localStorage.setItem('lr-layout',JSON.stringify(next));
 };
 const capture=()=>{
  const sel=window.getSelection();
  if(!sel?.rangeCount||sel.isCollapsed||!sel.toString().trim()){setChoice(null);return;}
  const range=sel.getRangeAt(0);
  const point=(node:Node,offset:number)=>{
   const el=(node instanceof Element?node:node.parentElement)?.closest<HTMLElement>('[data-line]');
   if(!el||!article.current?.contains(el))return;
   const before=document.createRange();before.selectNodeContents(el);before.setEnd(node,offset);
   return {line:Number(el.dataset.line),at:before.toString().length};
  };
  const a=point(range.startContainer,range.startOffset),b=point(range.endContainer,range.endOffset);
  if(a&&b)setChoice({legacy:!original,origin:original?undefined:{href:page.href,index:page.lines[a.line].index,last:page.lines[b.line].index},id:crypto.randomUUID(),bookId:book.id,page:place.page,line:a.line,start:a.at,endLine:b.line,end:b.at,text:sel.toString().trim(),title:page.title});
 };
 useEffect(()=>{
  document.addEventListener('selectionchange',capture);
  return ()=>document.removeEventListener('selectionchange',capture);
 });
 const record=async(mark:Mark,remove=false)=>{
  try{
   if(remove)await db.marks.delete(mark.id);else await db.marks.put(mark);
   setMarks(remove?marks.filter(m=>m.id!==mark.id):[...marks,mark]);
   setChoice(null);window.getSelection()?.removeAllRanges();
   setMessage(mark.start===undefined?(remove?t("书签已移除"):t("书签已保存")):(remove?t("已取消喜欢"):t("已加入我的喜欢")));
  }catch{setMessage(t("保存失败，请检查存储空间"));}
 };
 const likedChoice=choice&&highlights.find(m=>sameExcerpt(m,choice));
 const selectedUnit=choice&&local.find(u=>u.kind==='paragraph'&&u.sourceHref===page.href&&u.startBlock===page.lines[choice.line].index);
 const [quote,setQuote]=useState<{unit:ReadingUnit;text:string}>();
 const write=async()=>{
  if(!quote||!note.trim())return;
  await review(quote.unit,quote.text,note.trim());setNote('');setPanel(null);setMessage(t("已保存到我的书评"));
 };
 const pageMarks=[...marks].sort((a,b)=>a.page-b.page||a.line-b.line);
 return <><main className="timeline reader">
  <header className="sticky-head">
   <button aria-label={t("返回")} onClick={()=>history.back()}><ArrowLeft/></button>
   <strong>{book.title}</strong>
   <button aria-label={t("目录")} onClick={()=>toggle('目录')}><List/></button>
   <button aria-label={t("全书搜索")} onClick={()=>toggle('全书搜索')}><Search/></button>
   <button aria-label={t("书签与喜欢")} onClick={()=>toggle('书签与喜欢')}><BookMarked/></button>
   <button aria-label={t("排版")} onClick={()=>toggle('排版')}>Aa</button>
   <button aria-label={bookmark?t("移除书签"):t("添加书签")} onClick={()=>void record(bookmark??{...active,legacy:!original,bookId:book.id,title:page.title,id:crypto.randomUUID(),text:page.lines[active.line].text.slice(0,80)},!!bookmark)}><Bookmark fill={bookmark?'currentColor':'none'}/></button>
  </header>
  {!original&&<div className="legacy">{t("正在阅读旧版正文")} <button onClick={relink}>{t("关联原 EPUB")}</button></div>}
  <div ref={scroller} className="reading-scroll">
   <article className="chapter-body chapter-page" ref={article} style={{fontFamily:style.font,fontSize:style.size,lineHeight:style.height,maxWidth:style.width}}>
    {page.lines.map((l,i)=><div key={i} data-line={i} data-jump={i===place.line&&i>0?true:undefined} className={/^h/.test(l.tag)?'reading-title':l.tag==='blockquote'?'reading-quote':''}>
     {l.image?<img src={l.image} alt={t("书内插图")} onLoad={()=>{if(i<place.line&&scroller.current&&article.current){
      const el=article.current.children[place.line] as HTMLElement;
      scroller.current.scrollTop=el.offsetTop+(place.fraction??0)*el.offsetHeight;
     }}}/>:
      splitHighlight(l.text,i,highlights).map((chunk,k)=>chunk.marked?<mark key={k}>{chunk.text}</mark>:chunk.text)}
     {l.link&&<button aria-label={t("跳转到书内链接")} onClick={()=>{const loc=locate(pages,l.link!);if(loc)go(loc);else setMessage(t("未找到书内目标"));}}>↗</button>}
    </div>)}
   </article>
   <div className="reader-end">{place.page===pages.length-1?t("全书完"):t("本章完")}</div>
  </div>
  <footer>
   <progress value={current?.percent??0} max={100}/>
   <button disabled={!place.page} onClick={()=>go({page:place.page-1,line:0})}><ArrowLeft/>{t("上一章")}</button>
   <button onClick={()=>toggle('目录')}><span>{page.title}</span>{current?.percent??0}%</button>
   <button disabled={place.page===pages.length-1} onClick={()=>go({page:place.page+1,line:0})}>{t("下一章")}<ArrowRight/></button>
  </footer>
  {choice&&panel!=='写书评'&&<div className="selection-dock" onMouseDown={e=>e.preventDefault()}>
   <button aria-pressed={!!likedChoice} onClick={()=>void (likedChoice?record(likedChoice,true):record({...choice,createdAt:Date.now()}))}><Heart size={16} fill={likedChoice?'currentColor':'none'}/>{likedChoice?t("取消喜欢"):t("喜欢")}</button>
   <button onClick={()=>echo(choice.text,selectedUnit?.id)}><Compass size={16}/>{t("回声")}</button>
   {selectedUnit&&<button onClick={()=>{setQuote({unit:selectedUnit,text:choice.text});toggle('写书评');}}><MessageCircle size={16}/>{t("书评")}</button>}
   <button aria-label={t("关闭")} onClick={()=>setChoice(null)}><X size={15}/></button>
  </div>}
  {message&&<div className="toast" role="status">{message}</div>}
 </main>
  {panel&&<div className="reader-shade" onClick={()=>setPanel(null)}/>}
  <aside className="reader reader-panel" data-open={!!panel}>
    <header><strong>{t(panel??"目录")}</strong>{panel&&<button aria-label={t("关闭面板")} onClick={()=>setPanel(null)}><X/></button>}</header>
    {(!panel||panel==='目录')&&pages.map((p,i)=><button ref={place.page===i?tocActive:null} className="toc-row" key={i} aria-current={place.page===i?'page':undefined} onClick={()=>go({page:i,line:0})}>{i+1}　{p.title}</button>)}
    {panel==='全书搜索'&&<>
     <input type="search" autoFocus placeholder={t("搜索全书正文")} value={query} onChange={e=>setQuery(e.target.value)}/>
     {query&&<small>{hits.length===100?t("前 100"):hits.length} {t("个匹配段落")}</small>}
     {hits.map(h=><button className="toc-row" key={h.page+'-'+h.line} onClick={()=>go(h)}><small>{pages[h.page].title}</small>{h.text}</button>)}
    </>}
    {panel==='书签与喜欢'&&<>
     {!marks.length&&<p>{t("点右上角书签保存位置，或选中正文点「喜欢」。")}</p>}
     {pageMarks.map(m=><div className="saved-line" key={m.id}>
      <button className="toc-row" onClick={()=>go(m)}><small>{m.start===undefined?t("书签"):t("喜欢")} · {m.title}</small>{m.text}</button>
      <button aria-label={m.start===undefined?t("删除书签"):t("取消喜欢")} onClick={()=>void record(m,true)}>{m.start===undefined?<Trash2/>:<Heart fill="currentColor"/>}</button>
     </div>)}
    </>}
    {panel==='排版'&&<>
     <label>{t("字体")}<select value={style.font} onChange={e=>format({font:e.target.value})}><option value={defaults.font}>{t("宋体")}</option><option value={'Georgia, "Songti SC", SimSun, serif'}>{t("宋体 / Georgia")}</option><option value="system-ui, sans-serif">{t("系统黑体")}</option><option value="KaiTi, STKaiti, serif">{t("楷体")}</option></select></label>
     {([['size',t("字号"),14,30,1],['height',t("行距"),1.4,2.6,.05],['width',t("栏宽"),420,620,20]] as const).map(([field,name,min,max,step])=>
      <label key={field}>{name} · {style[field]}<input type="range" min={min} max={max} step={step} value={style[field]} onChange={e=>format({[field]:Number(e.target.value)})}/></label>)}
     <div className="reader-themes">{themes}<LanguageSwitch/></div>
     <button className="outline" onClick={()=>format(defaults)}>{t("重置排版")}</button>
    </>}
    {panel==='写书评'&&<><blockquote>{quote?.text}</blockquote><textarea autoFocus value={note} onChange={e=>setNote(e.target.value)} rows={6} placeholder={t("写下你的想法…")}/><button className="pill primary" disabled={!note.trim()} onClick={()=>void write()}>{t("保存书评")}</button></>}
   </aside>
 </>;
}
