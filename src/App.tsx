import {Fragment,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,BookOpen,ChevronDown,Compass,Download,Eye,EyeOff,Heart,Home,LibraryBig,MessageCircle,UserRound,Moon,Monitor,RefreshCw,Search,Send,Shuffle,Sun,Trash2,Upload,X} from 'lucide-react';
import {db,saveBook,removeBook,backup,restore} from './lib/db';
import type {FeedPost,Like,Review} from './lib/db';
import {saveDownload,reviewMarkdown} from './lib/export';
import {parseEpub} from './lib/epub';
import {segmentBook,contextFor,findEchoes} from './lib/fragments';
import type {ReadingUnit} from './lib/fragments';
import {REFRESH_SIZE,drawBatch,toFeedPosts} from './lib/feed';
import type {RandomStyle} from './lib/feed';
import type {Book} from './lib/types';

type Tab='feed'|'chapter'|'reviews'|'library';
type ReviewSubtab='notes'|'likes';
const textDate=(n:number)=>new Date(n).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const cleanSelected=(s:string)=>s.replace(/\s+/g,' ').trim().slice(0,100);
function parseSaved<T>(key:string,fallback:T):T{try{const x=localStorage.getItem(key);return x?JSON.parse(x) as T:fallback;}catch{return fallback;}}
function makeColor(id:string){let n=2166136261;for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;const hues=[18,26,34,42,50,58,330,345],hue=hues[n%hues.length],saturation=22+(n>>>8)%10,lightness=82+(n>>>16)%6;return `hsl(${hue} ${saturation}% ${lightness}%)`;}
type Theme='light'|'dark'|'system'|'paper';
function getSavedTheme():Theme{const saved=parseSaved<Theme|null>('lr-theme',null);if(saved==='light'||saved==='dark'||saved==='system'||saved==='paper')return saved;return parseSaved('lr-dark',false)?'dark':'light';}
export default function App(){
 const [tab,setTab]=useState<Tab>('feed');
 const [books,setBooks]=useState<Book[]>([]),[fragments,setFragments]=useState<ReadingUnit[]>([]),[chapters,setChapters]=useState<ReadingUnit[]>([]);
 const [posts,setPosts]=useState<FeedPost[]>([]),[likes,setLikes]=useState<Like[]>([]),[reviews,setReviews]=useState<Review[]>([]);
 const [anonymous,setAnonymous]=useState<boolean>(()=>parseSaved('lr-anonymous',false));
 const [randomStyle,setRandomStyle]=useState<RandomStyle>(()=>parseSaved('lr-random','balanced'));
 const [theme,setTheme]=useState<Theme>(getSavedTheme);
 const [themeMenuOpen,setThemeMenuOpen]=useState(false);
 const [enabled,setEnabled]=useState<string[]>(()=>parseSaved('lr-enabled',[]));
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[query,setQuery]=useState(''),[echo,setEcho]=useState<{seed:string;exclude?:string}|null>(null);
 const [chapter,setChapter]=useState<ReadingUnit|null>(null),[revealed,setRevealed]=useState<string[]>([]);
 const [expanded,setExpanded]=useState<string[]>([]),[textExpanded,setTextExpanded]=useState<string[]>([]),[draft,setDraft]=useState('');
 const [editing,setEditing]=useState<string|null>(null),[reviewOpen,setReviewOpen]=useState(false),[reviewSubtab,setReviewSubtab]=useState<ReviewSubtab>('notes');
 const [selected,setSelected]=useState(''),[selectionUnit,setSelectionUnit]=useState<string|undefined>();
 const [filtersOpen,setFiltersOpen]=useState(false);
 const uploadRef=useRef<HTMLInputElement>(null),restoreRef=useRef<HTMLInputElement>(null),bottomRef=useRef<HTMLDivElement>(null);
 const [detailId,setDetailId]=useState<string|null>(null);
 const [refreshMark,setRefreshMark]=useState<{boundary:string;anchor:string;offset:number;count:number}|null>(null);
 const pendingScroll=useRef<number|'reviews'|'echoes'|null>(null);
 const processing=useRef(false),initializing=useRef(false);
 const allUnits=useMemo(()=>[...fragments,...chapters],[fragments,chapters]);
 const unitMap=useMemo(()=>new Map(allUnits.map(u=>[u.id,u])),[allUnits]);
 const bookMap=useMemo(()=>new Map(books.map(b=>[b.id,b])),[books]);
 const likedSet=useMemo(()=>new Set(likes.map(l=>l.unitId)),[likes]);
 const enabledBooks=useMemo(()=>books.filter(b=>!enabled.includes(b.id)),[enabled,books]);
 const pool=useMemo(()=>fragments.filter(u=>!enabled.includes(u.bookId)),[fragments,enabled]);
 const chapterPool=useMemo(()=>chapters.filter(u=>!enabled.includes(u.bookId)),[chapters,enabled]);
 const counts=useMemo(()=>{const m=new Map<string,number>();for(const r of reviews)m.set(r.unitId,(m.get(r.unitId)||0)+1);return m;},[reviews]);
 const feedItems=useMemo(()=>[...posts].sort((a,b)=>b.createdAt-a.createdAt).filter(p=>{const u=unitMap.get(p.unitId);return u&&!enabled.includes(u.bookId);}),[posts,unitMap,enabled]);
 const matches=useMemo(()=>query.trim().length>=2?findEchoes(query,pool,undefined,35):[],[query,pool]);
 const echoes=useMemo(()=>echo?findEchoes(echo.seed,pool,echo.exclude,32):[],[echo,pool]);
 const detail=detailId?unitMap.get(detailId):undefined;
 const related=useMemo(()=>detail?findEchoes(detail.text,pool,detail.id,9):[],[detail,pool]);
 const comments=useMemo(()=>reviews.filter(r=>r.unitId===detailId).sort((a,b)=>b.createdAt-a.createdAt),[reviews,detailId]);
 const boundary=refreshMark&&feedItems.some(p=>p.id===refreshMark.boundary)?refreshMark:null;
 useEffect(()=>{
  const previous=history.scrollRestoration;
  history.scrollRestoration='manual';
  history.replaceState({},'');
  const restorePage=(e:PopStateEvent)=>{
   pendingScroll.current=e.state?.y??0;
   setDetailId(e.state?.unit??null);
  setEditing(null);setReviewOpen(false);setDraft('');setSelected('');
  };
  window.addEventListener('popstate',restorePage);
  return ()=>{window.removeEventListener('popstate',restorePage);history.scrollRestoration=previous;};
 },[]);
 useLayoutEffect(()=>{
  const target=pendingScroll.current;
  pendingScroll.current=null;
  if(typeof target==='number')window.scrollTo({top:target,behavior:'instant'});
  else if(target)document.getElementById(target)?.scrollIntoView({behavior:'instant'});
 },[detailId]);
 const openDetail=(unit:ReadingUnit,target:0|'reviews'|'echoes'=0)=>{
  if(unit.id===detailId){
    if(target==='reviews')setReviewOpen(true);
    if(target)document.getElementById(target)?.scrollIntoView();
   return;
  }
  history.replaceState({...history.state,y:window.scrollY},'');
  history.pushState({unit:unit.id},'');
  pendingScroll.current=target;
  setDetailId(unit.id);setSelected('');setEditing(null);setReviewOpen(target==='reviews');setDraft('');
 };
 const leaveDetail=()=>{
  if(detailId){history.replaceState({},'');setDetailId(null);}
  setEditing(null);setReviewOpen(false);setDraft('');setSelected('');
 };
 const refreshData=useCallback(async()=>{
  const [b,f,c,p,l,r]=await Promise.all([db.books.orderBy('importedAt').reverse().toArray(),db.fragments.toArray(),db.chapters.toArray(),db.posts.toArray(),db.likes.toArray(),db.reviews.toArray()]);
  setRefreshMark(null);setBooks(b);setFragments(f);setChapters(c);setPosts(p);setLikes(l);setReviews(r);
 },[]);
 useEffect(()=>{void refreshData();},[refreshData]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const apply=()=>{const resolved=theme==='system'?(media.matches?'dark':'light'):theme;document.documentElement.dataset.theme=resolved;localStorage.setItem('lr-dark',JSON.stringify(resolved==='dark'));};
  apply();localStorage.setItem('lr-theme',JSON.stringify(theme));
  if(theme==='system'){media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);}
 },[theme]);
 useEffect(()=>{localStorage.setItem('lr-anonymous',JSON.stringify(anonymous));},[anonymous]);
 useEffect(()=>{localStorage.setItem('lr-random',JSON.stringify(randomStyle));},[randomStyle]);
 useEffect(()=>{localStorage.setItem('lr-enabled',JSON.stringify(enabled));},[enabled]);
 const generate=useCallback(async(direction:'new'|'older',count:number)=>{
  if(processing.current||!pool.length)return;
  processing.current=true;
  try{
   const history=await db.posts.orderBy('createdAt').reverse().toArray();const candidates=drawBatch(pool,history,count,randomStyle);
   if(!candidates.length)return;
   const current=history.map(x=>x.createdAt);
   const top=Math.max(Date.now(),...current,0)+5;
   const bottom=(current.length?Math.min(...current):Date.now())-count-5;
   const batch=toFeedPosts(candidates,direction==='new'?top:bottom);
   await db.posts.bulkPut(batch);setPosts(prev=>[...prev,...batch]);
   if(direction==='new')window.scrollTo({top:0,behavior:'instant'});
   return batch.length;
  }finally{processing.current=false;}
 },[pool,randomStyle]);
 useEffect(()=>{
  if(!pool.length||posts.length||initializing.current)return;
  initializing.current=true;
  void generate('new',REFRESH_SIZE).finally(()=>{initializing.current=false;});
 },[pool.length,posts.length,generate]);
 useEffect(()=>{
  if(detailId||tab!=='feed'||echo||query.length>=2||!bottomRef.current||!pool.length)return;
  const observer=new IntersectionObserver(x=>{if(x.some(v=>v.isIntersecting))void generate('older',6);},{rootMargin:'350px'});
  observer.observe(bottomRef.current);return ()=>observer.disconnect();
 },[detailId,tab,echo,query,feedItems.length,pool.length,generate]);
 useEffect(()=>{if(chapter&&chapterPool.some(u=>u.id===chapter.id))return;setChapter(chapterPool[Math.floor(Math.random()*chapterPool.length)]||null);},[chapterPool,chapter?.id]);
 const chooseChapter=()=>{const choices=chapterPool.filter(u=>u.id!==chapter?.id),pool=choices.length?choices:chapterPool;setChapter(pool[Math.floor(Math.random()*pool.length)]||null);setRevealed([]);window.scrollTo(0,0);};
 const onImport=async(file:File)=>{
  setBusy(true);setNotice(`正在解析 ${file.name}…`);
  try{
   const parsed=await parseEpub(file);const bytes=await file.arrayBuffer();const digest=await crypto.subtle.digest('SHA-256',bytes);
   const id=Array.from(new Uint8Array(digest)).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
   const result=segmentBook(parsed,id);
   const book:Book={id,title:parsed.title,author:parsed.author,fileName:file.name,importedAt:Date.now(),fragmentCount:result.fragments.length,chapterCount:result.chapters.length};
   await saveBook(book,result.fragments,result.chapters);await refreshData();
   setNotice(`已导入《${parsed.title}》· ${result.fragments.length} 段 / ${result.chapters.length} 章`);
   setTab('feed');
  }catch(e){setNotice(`导入失败：${e instanceof Error?e.message:String(e)}`);}finally{setBusy(false);if(uploadRef.current)uploadRef.current.value='';}
 };
 const toggleLike=async(u:ReadingUnit)=>{if(likedSet.has(u.id))await db.likes.delete(u.id);else await db.likes.put({unitId:u.id,createdAt:Date.now()});setLikes(await db.likes.toArray());};
 const submitReview=async(unit:ReadingUnit)=>{
  if(!draft.trim())return;
  const old=editing?reviews.find(r=>r.id===editing):undefined;
  await db.reviews.put({id:old?.id||crypto.randomUUID(),unitId:unit.id,body:draft.trim(),createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()});
  setReviews(await db.reviews.toArray());setDraft('');setEditing(null);setReviewOpen(false);if(detail)requestAnimationFrame(()=>document.getElementById('reviews')?.scrollIntoView({behavior:'instant'}));else setNotice('书评已保存在当前设备');
 };
 const removeReview=async(r:Review)=>{if(!confirm('删除这条书评？'))return;await db.reviews.delete(r.id);setReviews(await db.reviews.toArray());};
 const showUnit=(unit:ReadingUnit)=>{
  if(unit.kind==='chapter'){leaveDetail();setChapter(unit);setTab('chapter');setRevealed([]);window.scrollTo(0,0);}
  else openDetail(unit);
 };
 const openEcho=(seed:string,exclude?:string)=>{leaveDetail();setEcho({seed,exclude});setTab('feed');setQuery('');setSelected('');window.scrollTo(0,0);};
 const onSelect=(u:ReadingUnit)=>{const s=cleanSelected(window.getSelection()?.toString()||'');if(s.length>=2){setSelected(s);setSelectionUnit(u.id);}};
 const lookup=(unit:ReadingUnit)=>bookMap.get(unit.bookId);
 const reviewEditor=(unit:ReadingUnit)=><div className="composer"><textarea aria-label="写下你的书评" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="这段文字让你想到了什么？写点自己的感受……" rows={3}/><div className="composer-bottom"><button className="outline" onClick={()=>{setEditing(null);setReviewOpen(false);setDraft('');}}>取消</button><span>仅自己可见</span><button className="pill primary" disabled={!draft.trim()} onClick={()=>void submitReview(unit)}><Send size={15}/> {editing?'保存修改':'保存书评'}</button></div></div>;
 const card=(unit:ReadingUnit,key:string,postId?:string)=>{
    const book=lookup(unit),isRevealed=!anonymous||revealed.includes(key)||revealed.includes(unit.id),commentCount=counts.get(unit.id)||0,isDetail=unit.id===detailId,isLong=!isDetail&&unit.text.length>520;
  const context=expanded.includes(key)?contextFor(unit,fragments,2):[];
  return <article className="post" key={key} id={postId?`post-${postId}`:undefined} onMouseUp={()=>onSelect(unit)} onTouchEnd={()=>onSelect(unit)}>
  <div className="avatar" aria-hidden="true" style={{backgroundColor:makeColor(isRevealed?(book?.author||unit.bookId):unit.bookId)}}><UserRound size={23} strokeWidth={1.7}/></div>
  <div className="post-main"><div className="post-header"><div className="post-identity"><strong>{isRevealed?(book?.author||'未知作者'):'匿名文字'}</strong>{unit.kind==='chapter'&&<><span>·</span><span>完整阅读</span></>}</div>{anonymous&&<button className="more" title={isRevealed?'隐藏来源':'查看来源'} onClick={()=>setRevealed(p=>p.includes(key)?p.filter(x=>x!==key):[...p,key])}>{isRevealed?<EyeOff size={17}/>:<Eye size={17}/>}</button>}</div>
    <div role={isDetail?undefined:'link'} tabIndex={isDetail?undefined:0}
     onClick={()=>{if(!isDetail&&window.getSelection()?.isCollapsed!==false)openDetail(unit);}}
     onKeyDown={e=>{if(!isDetail&&e.key==='Enter')openDetail(unit);}}
     className={`post-text ${isLong&&!textExpanded.includes(key)?'clamped':''}`}>{unit.text.split('\n\n').map((p,i)=><p key={i}>{p}</p>)}</div>
    {isLong&&<button className="text-expand" onClick={()=>setTextExpanded(v=>v.includes(key)?v.filter(x=>x!==key):[...v,key])}>{textExpanded.includes(key)?'收起':'展开全文'}</button>}
    {isRevealed&&<div className="book-line"><BookOpen size={13}/> 《{book?.title||'未知书籍'}》 · {unit.title}</div>}
    <div className="post-actions"><button className={likedSet.has(unit.id)?'liked':''} aria-label="喜欢" onClick={()=>void toggleLike(unit)}><Heart size={18} fill={likedSet.has(unit.id)?'currentColor':'none'}/><span>{likedSet.has(unit.id)?'已喜欢':'喜欢'}</span></button><button onClick={()=>openDetail(unit,'reviews')}><MessageCircle size={18}/><span>书评 {commentCount||''}</span></button><button onClick={()=>setExpanded(a=>a.includes(key)?a.filter(x=>x!==key):[...a,key])}><BookOpen size={18}/><span>上下文</span></button><button onClick={()=>openDetail(unit,'echoes')}><Compass size={18}/><span>回声</span></button></div>
    {expanded.includes(key)&&<div className="context-panel"><strong>原文前后</strong>{context.length?context.map(c=><p className={c.id===unit.id?'context-current':''} key={c.id}>{c.text}</p>):<p>没有找到相邻段落。</p>}<button onClick={()=>{const match=chapters.find(c=>c.bookId===unit.bookId&&c.sourceHref===unit.sourceHref&&c.startBlock<=unit.startBlock&&c.endBlock>=unit.endBlock);if(match)showUnit(match);else setNotice('暂未找到完整章节');}}>进入原文阅读 <ArrowRight size={14}/></button></div>}

   </div>
  </article>;
 };
 const changeTab=(next:Tab)=>{leaveDetail();setTab(next);setEcho(null);setQuery('');window.scrollTo({top:0,behavior:'auto'});};
 const refreshFeed=async()=>{
  if(processing.current)return;
  const first=feedItems[0]?.id;
  const head=document.querySelector('.sticky-head')!.getBoundingClientRect().bottom;
  const visible=Array.from(document.querySelectorAll<HTMLElement>('.post[id]')).find(el=>el.getBoundingClientRect().bottom>head);
  const anchor=visible?.id.slice(5)??first;
  const offset=visible?Math.max(0,head-visible.getBoundingClientRect().top):0;
  changeTab('feed');
  const count=await generate('new',REFRESH_SIZE);
  if(count&&first)setRefreshMark({boundary:first,anchor,offset,count});
 };
 const resumeReading=()=>{
  if(!boundary)return;
  const anchor=document.getElementById('post-'+boundary.anchor);
  const el=anchor??document.getElementById('post-'+boundary.boundary);
  const head=document.querySelector('.sticky-head')!.getBoundingClientRect().bottom;
  if(el)window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-head+(anchor?boundary.offset:0)-8,behavior:'instant'});
 };
 const exportReviews=(format:'md'|'json')=>{
  const all=reviews.map(r=>({review:r,unit:unitMap.get(r.unitId),book:unitMap.get(r.unitId)&&bookMap.get(unitMap.get(r.unitId)!.bookId)}));
  if(format==='md')saveDownload('LitReels-我的书评.md',reviewMarkdown(reviews,allUnits,books),'text/markdown;charset=utf-8');
  else saveDownload('LitReels-我的书评.json',JSON.stringify({exportedAt:new Date().toISOString(),reviews:all},null,2),'application/json');
 };
 const themeLabel=theme==='light'?'日间':theme==='dark'?'夜间':theme==='system'?'跟随系统':'纸张';
 const ThemeIcon=theme==='light'?Sun:theme==='dark'?Moon:theme==='system'?Monitor:BookOpen;
 const themeOptions:[Theme,string,typeof Sun][]=[['light','日间',Sun],['dark','夜间',Moon],['system','跟随系统',Monitor],['paper','纸张',BookOpen]];
 const chooseTheme=(next:Theme)=>{setTheme(next);setThemeMenuOpen(false);};
 const renderThemePicker=(placement:'sidebar'|'mobile')=><div className={`theme-picker ${placement}`}>
  <button className="theme-switch" onClick={()=>setThemeMenuOpen(open=>!open)} aria-haspopup="menu" aria-expanded={themeMenuOpen} aria-label={`主题：${themeLabel}`} title={`主题：${themeLabel}`}><ThemeIcon size={18}/><span>{placement==='sidebar'?`主题 · ${themeLabel}`:'主题'}</span><ChevronDown size={14}/></button>
  {themeMenuOpen&&<div className="theme-menu" role="menu" aria-label="选择主题">{themeOptions.map(([value,label,Icon])=><button key={value} role="menuitemradio" aria-checked={theme===value} className={theme===value?'selected':''} onClick={()=>chooseTheme(value)}><Icon size={17}/><span>{label}</span>{theme===value&&<span className="theme-check">✓</span>}</button>)}</div>}
 </div>;
 return <div className="layout">
  <aside className="sidebar"><div className="sidebar-inner"><button className="wordmark" onClick={()=>changeTab('feed')} aria-label="LitReels 首页"><span className="logo-mark">L</span><span>LitReels</span></button>
    <nav className="left-nav"><Nav selected={tab==='feed'} label="片段流" icon={<Home/>} onClick={()=>changeTab('feed')}/><Nav selected={tab==='chapter'} label="盲读章节" icon={<BookOpen/>} onClick={()=>changeTab('chapter')}/><Nav selected={tab==='reviews'&&reviewSubtab==='likes'} label="我的点赞" icon={<Heart/>} onClick={()=>{setReviewSubtab('likes');changeTab('reviews');}}/><Nav selected={tab==='reviews'&&reviewSubtab==='notes'} label="我的书评" icon={<MessageCircle/>} onClick={()=>{setReviewSubtab('notes');changeTab('reviews');}}/><Nav selected={tab==='library'} label="我的书架" icon={<LibraryBig/>} onClick={()=>changeTab('library')}/></nav>
   <button className="side-compose" onClick={()=>void refreshFeed()} disabled={!pool.length||busy}><Shuffle size={18}/> 给我一点文字</button>
  <div className="sidebar-foot">{renderThemePicker('sidebar')}<small>仅供个人使用 · Local-first</small></div>
  </div></aside>
    <main className="timeline">{detail?<><header className="sticky-head detail-head">
    <button aria-label="返回" onClick={()=>history.back()}><ArrowLeft size={21}/></button><strong>{detail.kind==='chapter'?'章节详情':'片段详情'}</strong>
   </header>
   {card(detail,'detail-'+detail.id)}
   <section id="reviews" className="thread">
    <div className="thread-heading"><h2>书评 <small>{comments.length}</small></h2><button className="pill primary" onClick={()=>{setEditing(null);setDraft('');setReviewOpen(v=>!v);}}><MessageCircle size={15}/>{reviewOpen?'收起':'写书评'}</button></div>
    {reviewOpen&&!editing&&reviewEditor(detail)}
    {comments.map(r=><article key={r.id} className="comment">
    <div className="review-top"><strong>你自己</strong><time>{textDate(r.createdAt)}</time></div>
     {editing===r.id?reviewEditor(detail):<><p className="review-body">{r.body}</p>
     <div className="review-footer"><button onClick={()=>{setEditing(r.id);setReviewOpen(true);setDraft(r.body);}}>编辑</button>
      <button className="danger" onClick={()=>void removeReview(r)}>删除</button></div></>}
    </article>)}
   </section>
   <section id="echoes" className="thread">
    <h2><Compass size={18}/>文字回声</h2>
    {related.map(u=>card(u,'related-'+u.id))}
    {!related.length&&<p>书架里暂时没有相似的片段。</p>}
   </section>
  </>:<><header className="sticky-head"><div><strong>{tab==='feed'?(echo?'文字回声':query?'检索片段':'为你流动'):tab==='chapter'?'盲读章节':tab==='reviews'?(reviewSubtab==='likes'?'我的点赞':'我的书评'):'我的书架'}</strong><small>{tab==='feed'?'From your own books':tab==='chapter'?'A random place to begin':tab==='reviews'?'Your private thoughts':'Local EPUB library'}</small></div></header>
  {tab==='feed'&&<>
   <div className="feed-tabs"><button className={!echo&&!query?'current':''} onClick={()=>{setEcho(null);setQuery('');}}>为你推荐</button><button className={echo||query?'current':''} onClick={()=>{if(!echo)setQuery('文字');}}>{echo?'文字回声':'探索书架'}</button></div>
    <div className="toolbar"><div className="tool-row"><button className="refresh" onClick={()=>void refreshFeed()} disabled={!pool.length||busy}><RefreshCw size={17}/> 刷新 {Math.min(pool.length||REFRESH_SIZE,REFRESH_SIZE)} 条</button><div className="search-holder"><Search size={16}/><input aria-label="搜索个人书库" value={query} onChange={e=>{setQuery(e.target.value);setEcho(null);}} placeholder="搜索自己的书…"/></div></div>
     <div className="feed-options"><label>随机方式 <select value={randomStyle} onChange={e=>setRandomStyle(e.target.value as RandomStyle)}><option value="balanced">均衡随机</option><option value="pure">完全随机</option></select></label><button className={`source-toggle ${anonymous?'on':''}`} aria-pressed={anonymous} onClick={()=>{setAnonymous(v=>!v);setRevealed([]);}}>{anonymous?<EyeOff size={16}/>:<Eye size={16}/>} {anonymous?'匿名':'显示作者'}</button><button onClick={()=>setFiltersOpen(v=>!v)}>选择参与的书（{enabledBooks.length}） <ChevronDown size={14}/></button></div>
    {filtersOpen&&<div className="book-filters">{books.map(b=><label key={b.id}><input type="checkbox" checked={!enabled.includes(b.id)} onChange={()=>setEnabled(v=>v.includes(b.id)?v.filter(x=>x!==b.id):[...v,b.id])}/>{b.title}</label>)}</div>}
   </div>
   {echo||query.length>=2?<><div className="results-banner"><button onClick={()=>{setEcho(null);setQuery('');}}><ArrowLeft size={16}/> 返回信息流</button><h2>{echo?`从「${echo.seed.slice(0,45)}${echo.seed.length>45?'…':''}」出发`:`关于「${query}」的片段`}</h2><p>基于字词重叠的本地检索，不是 AI 语义理解。</p></div>{(echo?echoes:matches).map(u=>card(u,`result-${u.id}`))}{!(echo?echoes:matches).length&&<div className="empty"><p>没有找到文字回声。换个词试试。</p></div>}</>:
   !pool.length?<Empty icon={<BookOpen size={30}/>} title="你的文字流还很安静" text="导入几本 EPUB，LitReels 就会从每一本里抽出自然段。五本以上更丰富，但一本也可以开始。" action="导入 EPUB" onClick={()=>changeTab('library')}/>:
   <>{boundary&&<div className="refresh-summary" role="status"><span>顶部新增 {boundary.count} 条</span><button onClick={resumeReading}>回到上次读到的地方 <ArrowDown size={14}/></button></div>}
   {feedItems.map(post=>{
    const unit=unitMap.get(post.unitId)!;
    return <Fragment key={post.id}>
     {post.id===boundary?.boundary&&<div className="divider">以上为本次刷新{post.id===boundary.anchor?' · 上次读到这里':''}</div>}
     {post.id===boundary?.anchor&&post.id!==boundary.boundary&&<div className="divider">上次读到这里</div>}
     {card(unit,post.id,post.id)}
    </Fragment>;
   })}<div className="load-more" ref={bottomRef}><button onClick={()=>void generate('older',6)}><ArrowDown size={16}/> 继续往下读旧片段</button><small>刷新只在顶部增加新内容，不删除你读过的片段</small></div></>}
  </>}
  {tab==='chapter'&&<><div className="chapter-controls"><span>随机从已导入的书里打开一个完整阅读单元</span><button className="source-toggle" onClick={()=>{setAnonymous(v=>!v);setRevealed([]);}}>{anonymous?<EyeOff size={16}/>:<Eye size={16}/>} {anonymous?'匿名中':'显示作者'}</button></div>{chapter?<><div className="chapter-intro"><span className="chapter-kicker">A RANDOM OPENING</span><h2>{anonymous&&!revealed.includes(chapter.id)?'一段尚未署名的文字':chapter.title}</h2><p>{anonymous&&!revealed.includes(chapter.id)?'读完后再决定要不要知道作者。':`${lookup(chapter)?.author||'未知作者'} · 《${lookup(chapter)?.title||'未知书籍'}》`}</p></div>{card(chapter,`chapter-${chapter.id}`)}<div className="chapter-bottom">{anonymous&&!revealed.includes(chapter.id)&&<button className="outline" onClick={()=>setRevealed(v=>[...v,chapter.id])}><Eye size={17}/> 揭晓来源</button>}<button className="pill primary" onClick={chooseChapter}><Shuffle size={17}/> 随机打开另一篇</button><button className="outline" onClick={()=>{const ordered=chapterPool.filter(c=>c.bookId===chapter.bookId);const idx=ordered.findIndex(x=>x.id===chapter.id);if(idx>=0&&idx<ordered.length-1){setChapter(ordered[idx+1]);setRevealed([]);}else setNotice('这是当前书籍最后一个阅读单元。');}}>继续读这本书 <ArrowRight size={16}/></button></div></>:<Empty icon={<BookOpen/>} title="还没有章节" text="导入 EPUB 后就能随机阅读完整章节、手记或诗歌。" action="打开书架" onClick={()=>changeTab('library')}/>}</>}
  {tab==='reviews'&&<><div className="reviews-header"><div><h2>写给文字的回信</h2><p>这些评论不会发布到互联网。它们只属于你。</p></div><div className="export-actions"><button onClick={()=>exportReviews('md')}><Download size={15}/> Markdown</button><button onClick={()=>exportReviews('json')}>JSON</button></div></div><div className="feed-tabs"><button className={reviewSubtab==='notes'?'current':''} onClick={()=>setReviewSubtab('notes')}>我的书评 · {reviews.length}</button><button className={reviewSubtab==='likes'?'current':''} onClick={()=>setReviewSubtab('likes')}>喜欢的文字 · {likes.length}</button></div>{reviewSubtab==='notes'?(reviews.length?[...reviews].sort((a,b)=>b.createdAt-a.createdAt).map(r=>{const u=unitMap.get(r.unitId),b=u&&lookup(u);return <article className="review-item" key={r.id}><div className="review-top"><strong>{b?.title||'已删除的书籍'}</strong><time>{textDate(r.createdAt)}</time></div><div className="review-quote">{u?.text.slice(0,180)||'原文已删除'}{u&&u.text.length>180?'…':''}</div>{editing===r.id?<div className="composer"><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={5}/><div className="composer-bottom"><button onClick={()=>setEditing(null)}>取消</button><button className="pill primary" onClick={()=>{if(u)void submitReview(u);else setNotice('原文已删除，无法编辑');}}>保存修改</button></div></div>:<p className="review-body">{r.body}</p>}<div className="review-footer"><button onClick={()=>{if(u)openDetail(u);}}>查看原文</button><button onClick={()=>{setEditing(r.id);setDraft(r.body);}}>编辑</button><button className="danger" onClick={()=>void removeReview(r)}><Trash2 size={15}/> 删除</button></div></article>;}):<Empty icon={<MessageCircle/>} title="还没有书评" text="读到让你停下来的段落，就像在社交软件下留言那样写下想法。" action="去读片段" onClick={()=>changeTab('feed')}/>):(likes.length?likes.map(l=>{const u=unitMap.get(l.unitId);return u?<div className="liked-item" key={l.unitId}>{card(u,`liked-${u.id}`)}</div>:null;}):<Empty icon={<Heart/>} title="还没有喜欢的文字" text="你点过喜欢的段落，会在这里重新出现。" action="浏览片段流" onClick={()=>changeTab('feed')}/>)}</>}
  {tab==='library'&&<><div className="library-head"><div><h2>你的书架</h2><p>导入无 DRM 的 EPUB，生成自然段落和章节索引。不识别日期、不上传文件。</p></div><button className="pill primary" disabled={busy} onClick={()=>uploadRef.current?.click()}><Upload size={17}/> {busy?'导入中':'导入 EPUB'}</button></div><div className="library-actions"><button onClick={async()=>saveDownload('LitReels-完整备份.json',JSON.stringify(await backup(),null,2),'application/json')}><Download size={16}/> 备份全部数据</button><button onClick={()=>restoreRef.current?.click()}>恢复 LitReels 备份</button></div>{!books.length?<Empty icon={<LibraryBig/>} title="一本书，也可以开始" text="像卡夫卡日记、加缪手记和碎片化散文都可以直接导入。目录、脚注和页码会尽量过滤。" action="选择 EPUB" onClick={()=>uploadRef.current?.click()}/>:<div className="book-list">{books.map(b=><div className="book-row" key={b.id}><div className="book-mini-cover" style={{background:makeColor(b.id)}}><BookOpen size={25}/></div><div className="book-row-main"><strong>{b.title}</strong><span>{b.author}</span><small>{b.fragmentCount.toLocaleString()} 个段落 · {b.chapterCount} 个章节单元</small></div><button className="delete-book" aria-label={`删除${b.title}`} onClick={async()=>{if(confirm(`删除《${b.title}》及相关书评、点赞、信息流记录？`)){await removeBook(b.id);await refreshData();setNotice('已删除书籍及其相关记录');}}}><Trash2 size={18}/></button></div>)}</div>}
   <div className="library-note"><strong>关于本地存储</strong><p>你的 EPUB 文本、书评与点赞保存在浏览器的 IndexedDB。换手机、清除网站数据或切换浏览器都可能丢失记录。建议定期备份；恢复备份将替换当前 LitReels 数据。</p></div></>}
  </>}
  <div className="mobile-spacer"/>
  </main>
  <aside className="right-rail"><div className="rail-inner"><div className="rail-card"><span className="rail-caption">YOUR PRIVATE LIBRARY</span><h2>让书<br/>重新遇见你<span className="mint-dot">.</span></h2><p>从读过的书里随机抽出文字。没有算法催促，没有陌生人的帖子。</p><div className="rail-stats"><div><strong>{books.length}</strong><span>本书</span></div><div><strong>{fragments.length.toLocaleString()}</strong><span>段文字</span></div><div><strong>{reviews.length}</strong><span>条书评</span></div></div></div><div className="rail-card soft"><h3>两种阅读方式</h3><button onClick={()=>changeTab('feed')}><Shuffle size={17}/> 极致碎片 · 段落流 <ArrowRight size={15}/></button><button onClick={()=>changeTab('chapter')}><BookOpen size={17}/> 盲读 · 完整章节 <ArrowRight size={15}/></button></div><p className="rail-foot">LitReels · 阅读自己的书，而不是别人的信息流。<br/>本地存储 · 无账号 · 无通知</p></div></aside>
    <nav className="mobile-nav"><button className={tab==='feed'?'active':''} onClick={()=>changeTab('feed')}><Home size={21}/><span>片段</span></button><button className={tab==='chapter'?'active':''} onClick={()=>changeTab('chapter')}><BookOpen size={21}/><span>盲读</span></button><button className={tab==='reviews'?'active':''} onClick={()=>{setReviewSubtab('notes');changeTab('reviews');}}><MessageCircle size={21}/><span>书评</span></button><button className={tab==='library'?'active':''} onClick={()=>changeTab('library')}><LibraryBig size={21}/><span>书架</span></button>{renderThemePicker('mobile')}</nav>
  {selected&&(detail||tab==='feed')&&<div className="selection-dock"><span>“{selected.slice(0,27)}{selected.length>27?'…':''}”</span><button onClick={()=>openEcho(selected,selectionUnit)}>用这个词漫游 <ArrowRight size={15}/></button><button aria-label="关闭" onClick={()=>setSelected('')}><X size={15}/></button></div>}
  {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="关闭消息"><X size={15}/></button></div>}
  <input type="file" hidden ref={uploadRef} accept=".epub,application/epub+zip" onChange={e=>{const f=e.target.files?.[0];if(f)void onImport(f);}}/>
  <input type="file" hidden ref={restoreRef} accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void (async()=>{try{await restore(JSON.parse(await f.text()));await refreshData();setNotice('备份恢复完成');}catch(err){setNotice(`恢复失败：${String(err)}`)}finally{if(restoreRef.current)restoreRef.current.value='';}})();}}/>
 </div>;
}
function Nav({selected,label,icon,onClick}:{selected:boolean;label:string;icon:ReactNode;onClick:()=>void}){return <button className={`nav-link ${selected?'active':''}`} onClick={onClick}>{icon}<span>{label}</span></button>;}
function Empty({icon,title,text,action,onClick}:{icon:ReactNode;title:string;text:string;action:string;onClick:()=>void}){return <div className="empty"><div className="empty-icon">{icon}</div><h2>{title}</h2><p>{text}</p><button className="pill primary" onClick={onClick}>{action}</button></div>;}
