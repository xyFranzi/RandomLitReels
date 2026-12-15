import {useLanguage,LanguageSwitch} from './language';
import {Fragment,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,Book as ClosedBook,BookOpen,SlidersHorizontal,ChevronDown,Compass,Download,Eye,EyeOff,Feather,Heart,Mail,BookPlus,LibraryBig,MessageCircle,UserRound,Moon,Monitor,RefreshCw,Search,Send,Shuffle,Sun,Trash2,Upload,X} from 'lucide-react';
import {db,saveBook,removeBook,backup,restore,rememberEcho} from './lib/db';
import type {FeedPost,Like,Review} from './lib/db';
import {liveQuery} from 'dexie';
import type {Mark} from './lib/types';
import {favoritesOf} from './lib/favorites';
import {saveDownload,groupNotes,notesMarkdown,notesZip,notesForBook} from './lib/export';
import {DeleteBookDialog} from './components/DeleteBookDialog';
import {parseEpub} from './lib/epub';
import {FirstBook,MoreBooks} from './components/ImportGuide';
import {Signature} from './components/Signature';
import {FeedOverview} from './components/FeedOverview';
import {guessPool,knownAuthor} from './lib/guess';
import {ChapterView} from './ChapterView';
import {EchoPage} from './EchoPage';
import type {EchoSeed} from './EchoPage';
import {chaptersForBook,segmentBook,contextFor,findEchoes} from './lib/fragments';
import type {ReadingUnit} from './lib/fragments';
import {REFRESH_SIZE,modes,distinctFragments,drawBatch,toFeedPosts} from './lib/feed';
import type {RandomStyle} from './lib/feed';
import {Reader} from './Reader';
import type {ReaderTarget} from './Reader';
import {Shelf,Resume,RecentEchoes,Cover} from './Shelf';
import './reading.css';
import type {Book,Progress,Exploration} from './lib/types';

type Tab='reading'|'echo'|'feed'|'chapter'|'reviews'|'library';
type ReviewSubtab='notes'|'likes';

const cleanSelected=(s:string)=>s.replace(/\s+/g,' ').trim().slice(0,100);
function parseSaved<T>(key:string,fallback:T):T{try{const x=localStorage.getItem(key);return x?JSON.parse(x) as T:fallback;}catch{return fallback;}}
function makeColor(id:string){let n=2166136261;for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;const hues=[18,26,34,42,50,58,330,345],hue=hues[n%hues.length],saturation=22+(n>>>8)%10,lightness=82+(n>>>16)%6;return `hsl(${hue} ${saturation}% ${lightness}%)`;}
const themeOptions=[
 ['light','日间',Sun],['dark','夜间',Moon],['system','跟随系统',Monitor]
] as const;
type Theme=typeof themeOptions[number][0];
function getSavedTheme():Theme{
 const saved=parseSaved<string|null>('lr-theme',null);
 if(saved==='paper'||saved==='green'||saved==='soft')return 'light';
 return themeOptions.find(([value])=>value===saved)?.[0]??(parseSaved('lr-dark',false)?'dark':'light');
}
export default function App(){
 const {t,locale,english,author,appName}=useLanguage();
 const textDate=(n:number)=>new Date(n).toLocaleString(locale,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const [reader,setReader]=useState<ReaderTarget|null>(null);
 const [progress,setProgress]=useState<Map<string,Progress>>(new Map());
 const [recent,setRecent]=useState<Exploration[]>([]);
 const [trail,setTrail]=useState<EchoSeed[]>([]);
 const linkRef=useRef<HTMLInputElement>(null);
 const relinkId=useRef<string|null>(null);
 const [ready,setReady]=useState(false);
 const updateProgress=useCallback((p:Progress)=>setProgress(old=>new Map(old).set(p.bookId,p)),[]);
 const [tab,setTab]=useState<Tab>('feed');
 const [books,setBooks]=useState<Book[]>([]),[fragments,setFragments]=useState<ReadingUnit[]>([]),[chapters,setChapters]=useState<ReadingUnit[]>([]);
 const [posts,setPosts]=useState<FeedPost[]>([]),[likes,setLikes]=useState<Like[]>([]),[reviews,setReviews]=useState<Review[]>([]);
 const [feedAnonymous,setFeedAnonymous]=useState<boolean>(()=>parseSaved('lr-anonymous',true));
 const [blindAnonymous,setBlindAnonymous]=useState<boolean>(()=>parseSaved('lr-blind-anonymous',true));
 const anonymous=tab==='chapter'?blindAnonymous:feedAnonymous;
 const setAnonymous=tab==='chapter'?setBlindAnonymous:setFeedAnonymous;
 const [randomStyle,setRandomStyle]=useState<RandomStyle>(()=>parseSaved('lr-random','balanced'));
 const [theme,setTheme]=useState<Theme>(getSavedTheme);
 const [themeMenuOpen,setThemeMenuOpen]=useState(false);
 const [enabled,setEnabled]=useState<string[]>(()=>parseSaved('lr-enabled',[]));
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[query,setQuery]=useState(''),[echo,setEcho]=useState<EchoSeed|null>(null);
 const [chapter,setChapter]=useState<ReadingUnit|null>(null);
 const [feedRevealed,setFeedRevealed]=useState<string[]>([]);
 const [blindRevealed,setBlindRevealed]=useState<string[]>([]);
 const revealed=tab==='chapter'?blindRevealed:feedRevealed;
 const setRevealed=tab==='chapter'?setBlindRevealed:setFeedRevealed;
 const blindHidden=blindAnonymous&&!blindRevealed.includes(chapter?.id??'');
 const [expanded,setExpanded]=useState<string[]>([]),[textExpanded,setTextExpanded]=useState<string[]>([]),[draft,setDraft]=useState('');
 const [editing,setEditing]=useState<string|null>(null),[reviewOpen,setReviewOpen]=useState(false),[reviewSubtab,setReviewSubtab]=useState<ReviewSubtab>('notes');
 const [selected,setSelected]=useState(''),[selectionUnit,setSelectionUnit]=useState<string|undefined>();
 const [searchOpen,setSearchOpen]=useState(false);
 const [filtersOpen,setFiltersOpen]=useState(false);
 const uploadRef=useRef<HTMLInputElement>(null),restoreRef=useRef<HTMLInputElement>(null),bottomRef=useRef<HTMLDivElement>(null);
 const [detailId,setDetailId]=useState<string|null>(null);
 const [refreshMark,setRefreshMark]=useState<{boundary:string;anchor:string;offset:number;count:number}|null>(null);
 const pendingScroll=useRef<number|'reviews'|null>(null);
 const imported=useRef<string|null>(null);
 const processing=useRef(false),initializing=useRef(false);
 const allUnits=useMemo(()=>[...fragments,...chapters],[fragments,chapters]);
 const unitMap=useMemo(()=>new Map(allUnits.map(u=>[u.id,u])),[allUnits]);
 const bookMap=useMemo(()=>new Map(books.map(b=>[b.id,b])),[books]);
 const [anonymousHue]=useState(()=>Math.random()*360);
 const anonymousAvatars=useMemo(()=>{
  const hues=new Map<string,number>();
  // Assign oldest first so new imports keep existing colors. The golden angle spaces out successive hues.
  return new Map([...books].reverse().map(book=>{
   const author=book.author.trim();
   const key=knownAuthor(author)?`author:${author}`:`book:${book.id}`;
   const hue=hues.get(key)??(anonymousHue+hues.size*137.508)%360;
   hues.set(key,hue);
   return [book.id,{
    backgroundColor:`color-mix(in srgb,var(--bg),hsl(${hue} 55% 52%) 22%)`,
    color:`color-mix(in srgb,var(--text),hsl(${hue} 65% 45%) 32%)`
   }];
  }));
 },[books,anonymousHue]);
 const reading=reader&&bookMap.get(reader.id);
 const started=useMemo(()=>books.filter(b=>progress.has(b.id)).sort((a,b)=>progress.get(b.id)!.updatedAt-progress.get(a.id)!.updatedAt),[books,progress]);
 const likedSet=useMemo(()=>new Set(likes.map(l=>l.unitId)),[likes]);
 const [marks,setMarks]=useState<Mark[]>([]);
 useEffect(()=>{
  const subscription=liveQuery(()=>db.marks.toArray()).subscribe(setMarks);
  return ()=>subscription.unsubscribe();
 },[]);
 const favorites=useMemo(()=>favoritesOf(likes,marks),[likes,marks]);
 const enabledBooks=useMemo(()=>books.filter(b=>!enabled.includes(b.id)),[enabled,books]);
 const guessing=useMemo(()=>guessPool(enabledBooks),[enabledBooks]);
 const pool=useMemo(()=>fragments.filter(u=>!enabled.includes(u.bookId)),[fragments,enabled]);
 const drawable=useMemo(()=>distinctFragments(pool),[pool]);
 const chapterPool=useMemo(()=>chapters.filter(u=>!enabled.includes(u.bookId)),[chapters,enabled]);
 const counts=useMemo(()=>{const m=new Map<string,number>();for(const r of reviews)m.set(r.unitId,(m.get(r.unitId)||0)+1);return m;},[reviews]);
 const feedItems=useMemo(()=>[...posts].sort((a,b)=>b.createdAt-a.createdAt).filter(p=>{const u=unitMap.get(p.unitId);return u&&!enabled.includes(u.bookId);}),[posts,unitMap,enabled]);
 const matches=useMemo(()=>{
  const term=query.trim().toLowerCase();
  return term?pool.filter(u=>u.text.toLowerCase().includes(term)).slice(0,50):[];
 },[query,pool]);
 const source=echo?.exclude?unitMap.get(echo.exclude):undefined;
 const ordered=useMemo(()=>chapter?chaptersForBook(chapters,chapter.bookId):[],[chapters,chapter?.bookId]);
 const savePosition=()=>history.replaceState({...history.state,tab,echo,trail,reader:reader?{id:reader.id}:null,query,searchOpen,filtersOpen,y:window.scrollY},'');
 const detail=detailId?unitMap.get(detailId):undefined;
 const related=useMemo(()=>detail?findEchoes(detail.text,pool,detail.id,9):[],[detail,pool]);
 const comments=useMemo(()=>reviews.filter(r=>r.unitId===detailId).sort((a,b)=>b.createdAt-a.createdAt),[reviews,detailId]);
 const boundary=refreshMark&&feedItems.some(p=>p.id===refreshMark.boundary)?refreshMark:null;
 useLayoutEffect(()=>{
  const previous=history.scrollRestoration;
  history.scrollRestoration='manual';
  history.replaceState({},'');
  const restorePage=(e:PopStateEvent)=>{
   pendingScroll.current=e.state?.y??0;
   if(e.state?.tab){
    setTab(e.state.tab);setEcho(e.state.echo??null);setQuery(e.state.query??'');
    setSearchOpen(!!e.state.searchOpen);setFiltersOpen(!!e.state.filtersOpen);
   }
   setReader(e.state?.reader??null);setTrail(e.state?.trail??[]);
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
 },[detailId,tab,echo,reader]);
 const openDetail=(unit:ReadingUnit,target:0|'reviews'=0)=>{
  if(unit.id===detailId){
    if(target==='reviews')setReviewOpen(true);
    if(target)document.getElementById(target)?.scrollIntoView();
   return;
  }
  savePosition();
  history.pushState({unit:unit.id,tab,echo,trail,query,searchOpen,filtersOpen},'');
  pendingScroll.current=target;
  setDetailId(unit.id);setSelected('');setEditing(null);setReviewOpen(target==='reviews');setDraft('');
 };
 const leaveDetail=()=>{
  if(detailId){history.replaceState({},'');setDetailId(null);}
  setEditing(null);setReviewOpen(false);setDraft('');setSelected('');
 };
 const refreshData=useCallback(async()=>{
  const [b,f,c,p,l,r]=await Promise.all([db.books.orderBy('importedAt').reverse().toArray(),db.fragments.toArray(),db.chapters.toArray(),db.posts.toArray(),db.likes.toArray(),db.reviews.toArray()]);
  const [positions,explored]=await Promise.all([db.progress.toArray(),db.explorations.orderBy('updatedAt').reverse().toArray()]);
  setReady(true);setProgress(new Map(positions.map(v=>[v.bookId,v])));setRecent(explored);
  setRefreshMark(null);setBooks(b);setFragments(f);setChapters(c);setChapter(old=>c.find(u=>u.id===old?.id)??null);setPosts(p);setLikes(l);setReviews(r);
 },[]);
 useEffect(()=>{void refreshData();},[refreshData]);
 useEffect(()=>{
  if(!notice.startsWith(t("已导入"))||notice.includes(t("失败")))return;
  const timer=setTimeout(()=>setNotice(''),3500);
  return ()=>clearTimeout(timer);
 },[notice]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const apply=()=>{
   const resolved=theme==='system'?(media.matches?'dark':'light'):theme;
   const root=document.documentElement;
   root.dataset.theme=resolved;
   document.querySelector('meta[name="theme-color"]')?.setAttribute('content',getComputedStyle(root).getPropertyValue('--bg').trim());
   localStorage.setItem('lr-dark',JSON.stringify(resolved==='dark'));
  };
  apply();localStorage.setItem('lr-theme',JSON.stringify(theme));
  if(theme==='system'){media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);}
 },[theme]);
 useEffect(()=>{localStorage.setItem('lr-anonymous',JSON.stringify(feedAnonymous));},[feedAnonymous]);
 useEffect(()=>{localStorage.setItem('lr-blind-anonymous',JSON.stringify(blindAnonymous));},[blindAnonymous]);
 useEffect(()=>{localStorage.setItem('lr-random',JSON.stringify(randomStyle));},[randomStyle]);
 useEffect(()=>{localStorage.setItem('lr-enabled',JSON.stringify(enabled));},[enabled]);
 const generate=useCallback(async(direction:'new'|'older',count:number,priority?:string)=>{
  if(processing.current||!drawable.length)return;
  processing.current=true;
  try{
   const batch=await db.transaction('rw',db.posts,async()=>{
    const history=await db.posts.orderBy('createdAt').reverse().toArray();
    const older=direction==='older';
    const candidates=drawBatch(drawable,history,count,randomStyle,{older,priority});
    const start=older?(history.at(-1)?.createdAt??Date.now())-count:Math.max(Date.now(),(history[0]?.createdAt??0)+1);
    const drawnAt=history.reduce((t,p)=>Math.max(t,(p.drawnAt??p.createdAt)+1),Date.now());
    const rows=toFeedPosts(candidates,start,drawnAt,older);
    await db.posts.bulkPut(rows);
    return rows;
   });
   setPosts(prev=>[...prev,...batch]);
   if(direction==='new')window.scrollTo({top:0,behavior:'instant'});
   return batch.length;
  }finally{processing.current=false;}
 },[drawable,randomStyle]);
 useEffect(()=>{
  if(!drawable.length||initializing.current||busy)return;
  const priority=imported.current;
  if(feedItems.length&&!priority)return;
  imported.current=null;
  initializing.current=true;
  const first=feedItems[0]?.id;
  void generate('new',REFRESH_SIZE,priority??undefined).then(count=>{
   if(first&&count)setRefreshMark({boundary:first,anchor:first,offset:0,count});
  }).finally(()=>{initializing.current=false;});
 },[drawable,feedItems,busy,generate]);
 useEffect(()=>{
  if(busy||reader||detailId||tab!=='feed'||query.trim()||!bottomRef.current||!pool.length)return;
  const observer=new IntersectionObserver(x=>{if(x.some(v=>v.isIntersecting))void generate('older',6);},{rootMargin:'350px'});
  observer.observe(bottomRef.current);return ()=>observer.disconnect();
 },[busy,reader,detailId,tab,query,feedItems.length,pool.length,generate]);
 useEffect(()=>{if(chapter&&chapterPool.some(u=>u.id===chapter.id))return;setChapter(chapterPool[Math.floor(Math.random()*chapterPool.length)]||null);},[chapterPool,chapter?.id]);
 const navigateChapter=(unit:ReadingUnit)=>{
  setChapter(unit);setBlindRevealed([]);setSelected('');window.scrollTo({top:0,behavior:'instant'});
 };
 const chooseChapter=()=>{
  const choices=chapterPool.filter(u=>u.id!==chapter?.id);
  if(choices.length)navigateChapter(choices[Math.floor(Math.random()*choices.length)]);
 };
 const openReader=(id:string,unit?:string,markId?:string)=>{
  savePosition();
  history.pushState({tab:'reading',reader:{id}},'');
  setTab('reading');setDetailId(null);setFiltersOpen(false);setSearchOpen(false);setEcho(null);
  setReader({id,unit,markId});setSelected('');setNotice('');setThemeMenuOpen(false);
  pendingScroll.current=0;
 };
 const linkFile=(id:string)=>{if(!busy){relinkId.current=id;linkRef.current?.click();}};
 const pickBooks=()=>{if(!busy)uploadRef.current?.click();};
 const onImport=async(files:File[],linkId?:string)=>{
  if(busy||!files.length)return;
  setBusy(true);
  const added=new Set<string>(),errors:string[]=[];
  let total=0,priority:string|undefined;
  try{
   for(const [index,file] of files.entries()){
    setNotice(`${english?"Importing":"正在导入"} ${index+1} / ${files.length} · ${file.name}`);
    try{
     if(!/\.epub$/i.test(file.name)&&file.type!=='application/epub+zip')throw Error(t("请选择 EPUB 文件"));
     const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
     const id=Array.from(new Uint8Array(digest)).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
     if(linkId&&linkId!==id)throw Error(t("请选择原来导入的同一份 EPUB 文件"));
     if(added.has(id))continue;
     const parsed=await parseEpub(file,false,t);
     const result=segmentBook(parsed,id);
     const book:Book={id,cover:parsed.cover,original:true,title:parsed.title,author:parsed.author,fileName:file.name,importedAt:Date.now(),fragmentCount:result.fragments.length,chapterCount:result.chapters.length};
     await saveBook(book,result.fragments,result.chapters,file);
     added.add(id);total+=book.fragmentCount;
     if(book.fragmentCount&&!enabled.includes(id))priority=id;
    }catch(error){errors.push(file.name+' · '+(error instanceof Error?error.message:String(error)));}
   }
   if(added.size){
    await refreshData();
    if(linkId){if(reader)setReader({id:linkId});}
    else{imported.current=priority??null;changeTab('feed');}
   }
   const success=added.size?english?`Imported books · ${added.size} · Passages · ${total.toLocaleString(locale)}`:`已导入 ${added.size} 本书，共 ${total.toLocaleString()} 个片段`:'';
   setNotice(errors.length?[success,english?`Import failed (${errors.length}) · ${errors[0]}`:`${errors.length} 个文件导入失败，${errors[0]}`].filter(Boolean).join(english?'. ':'。'):success);
  }catch(error){setNotice(t("书架更新失败，")+String(error));}
  finally{setBusy(false);}
 };
 const toggleLike=async(u:ReadingUnit)=>{if(likedSet.has(u.id))await db.likes.delete(u.id);else await db.likes.put({unitId:u.id,createdAt:Date.now()});setLikes(await db.likes.toArray());};
 const submitReview=async(unit:ReadingUnit)=>{
  if(!draft.trim())return;
  const old=editing?reviews.find(r=>r.id===editing):undefined;
  await db.reviews.put({quote:old?.quote,id:old?.id||crypto.randomUUID(),unitId:unit.id,body:draft.trim(),createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()});
  setReviews(await db.reviews.toArray());setDraft('');setEditing(null);setReviewOpen(false);if(detail)requestAnimationFrame(()=>document.getElementById('reviews')?.scrollIntoView({behavior:'instant'}));else setNotice(t("书评已保存在当前设备"));
 };
 const removeReview=async(r:Review)=>{if(!confirm(t("删除这条书评？")))return;await db.reviews.delete(r.id);setReviews(await db.reviews.toArray());};
 const openEcho=(seed:string,exclude?:string,path?:EchoSeed[])=>{
  const next={seed,exclude};
  const route=path??(tab==='echo'&&echo&&echo.seed!==seed?[...trail,echo].slice(-15):[]);
  savePosition();
  history.pushState({tab:'echo',echo:next,trail:route,fromEchoLink:true},'');
  void rememberEcho(seed,exclude,exclude?unitMap.get(exclude)?.bookId:reader?.id).then(setRecent);
  setReader(null);setTrail(route);
  setDetailId(null);setSelected('');setEditing(null);setReviewOpen(false);setDraft('');
  setTab('echo');setEcho(next);setFiltersOpen(false);setSearchOpen(false);setQuery('');
  pendingScroll.current=0;
 };
 const onSelect=(u:ReadingUnit)=>{const s=cleanSelected(window.getSelection()?.toString()||'');if(s.length>=2){setSelected(s);setSelectionUnit(u.id);}};
 const lookup=(unit:ReadingUnit)=>bookMap.get(unit.bookId);
 const reviewEditor=(unit:ReadingUnit)=><div className="composer"><textarea aria-label={t("写下你的书评")} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={t("这段文字让你想到了什么？写点自己的感受……")} rows={3}/><div className="composer-bottom"><button className="outline" onClick={()=>{setEditing(null);setReviewOpen(false);setDraft('');}}>{t("取消")}</button><span>{t("仅自己可见")}</span><button className="pill primary" disabled={!draft.trim()} onClick={()=>void submitReview(unit)}><Send size={15}/> {editing?t("保存修改"):t("保存书评")}</button></div></div>;
 const card=(unit:ReadingUnit,key:string,postId?:string)=>{
    const book=lookup(unit),isRevealed=!anonymous||revealed.includes(key)||revealed.includes(unit.id),commentCount=counts.get(unit.id)||0,isDetail=unit.id===detailId,isLong=!isDetail&&unit.text.length>520;
  const unsigned=tab==='feed'&&anonymous&&unit.kind==='paragraph'&&book;
  const toggleSource=()=>setRevealed(p=>p.includes(key)?p.filter(x=>x!==key):[...p,key]);
  const context=expanded.includes(key)?contextFor(unit,fragments,2):[];
  return <article className="post" key={key} id={postId?`post-${postId}`:undefined} onMouseUp={()=>onSelect(unit)} onTouchEnd={()=>onSelect(unit)}>
  {unsigned&&!isRevealed?<div className="avatar" aria-hidden="true" style={anonymousAvatars.get(unit.bookId)}><Feather size={21} strokeWidth={1.6}/></div>:
  tab==='feed'&&book&&isRevealed?<div className="avatar" aria-hidden="true"><Cover key={book.id} book={book} compact/></div>:
  <div className="avatar" aria-hidden="true" style={{backgroundColor:makeColor(isRevealed?(book?.author||unit.bookId):unit.bookId)}}><UserRound size={23} strokeWidth={1.7}/></div>}
  <div className="post-main"><div className="post-header"><div className="post-identity"><strong>{isRevealed?(author(book?.author)):unsigned?t("未署名"):t("匿名文字")}</strong>{unit.kind==='chapter'&&<><span>·</span><span>{t("完整阅读")}</span></>}</div>{anonymous&&!unsigned&&<button className="more" title={isRevealed?t("隐藏来源"):t("查看来源")} onClick={toggleSource}>{isRevealed?<EyeOff size={17}/>:<Eye size={17}/>}</button>}</div>
    <div role={isDetail?undefined:'link'} tabIndex={isDetail?undefined:0}
     onClick={()=>{if(!isDetail&&window.getSelection()?.isCollapsed!==false)openDetail(unit);}}
     onKeyDown={e=>{if(!isDetail&&e.key==='Enter')openDetail(unit);}}
     className={`post-text ${isLong&&!textExpanded.includes(key)?'clamped':''}`}>{unit.text.split('\n\n').map((p,i)=><p key={i}>{p}</p>)}</div>
    {isLong&&<button className="text-expand" onClick={()=>setTextExpanded(v=>v.includes(key)?v.filter(x=>x!==key):[...v,key])}>{textExpanded.includes(key)?t("收起"):t("展开全文")}</button>}
    {unsigned?<Signature book={book} title={unit.title} pool={guessing} revealed={isRevealed}
     toggle={toggleSource} read={()=>openReader(unit.bookId,unit.id)}/>:isRevealed&&<div className="book-line"><BookOpen size={13}/> 《{book?.title||t("未知书籍")}》 · {unit.title}</div>}
    <div className="post-actions"><button className={likedSet.has(unit.id)?'liked':''} aria-label={t("喜欢")} onClick={()=>void toggleLike(unit)}><Heart size={18} fill={likedSet.has(unit.id)?'currentColor':'none'}/><span>{likedSet.has(unit.id)?t("已喜欢"):t("喜欢")}</span></button><button onClick={()=>openDetail(unit,'reviews')}><MessageCircle size={18}/><span>{t("书评")} {commentCount||''}</span></button>{unit.kind!=='chapter'&&<button onClick={()=>setExpanded(a=>a.includes(key)?a.filter(x=>x!==key):[...a,key])}><BookOpen size={18}/><span>{t("上下文")}</span></button>}<button onClick={()=>openEcho(unit.text,unit.id)}><Compass size={18}/><span>{tab==='echo'&&!detail?t("继续回声"):t("回声")}</span></button></div>
    {expanded.includes(key)&&<div className="context-panel"><strong>{t("原文前后")}</strong>{context.length?context.map(c=><p className={c.id===unit.id?'context-current':''} key={c.id}>{c.text}</p>):<p>{t("没有找到相邻段落。")}</p>}<button onClick={()=>openReader(unit.bookId,unit.id)}>{t("进入原文阅读")} <ArrowRight size={14}/></button></div>}

   </div>
  </article>;
 };
 const changeTab=(next:Tab)=>{
  if(next==='chapter'&&tab!=='chapter')setBlindRevealed([]);
  leaveDetail();setReader(null);setTrail([]);setTab(next);setEcho(null);setQuery('');setSearchOpen(false);setFiltersOpen(false);setThemeMenuOpen(false);
  history.replaceState({tab:next},'');window.scrollTo({top:0,behavior:'instant'});
 };
 const refreshFeed=async()=>{
  if(processing.current)return;
  const first=feedItems[0]?.id;
  const head=document.querySelector('.sticky-head')?.getBoundingClientRect().bottom??0;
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
 const [includeBoth,setIncludeBoth]=useState(false);
 const [reviewBookId,setReviewBookId]=useState('');
 const reviewedBooks=useMemo(()=>{
  const totals=new Map<string,number>();
  for(const review of reviews){
   const id=unitMap.get(review.unitId)?.bookId;
   if(id)totals.set(id,(totals.get(id)??0)+1);
  }
  return books.filter(b=>totals.has(b.id)).map(book=>({book,count:totals.get(book.id)}));
 },[reviews,unitMap,books]);
 const filterBook=reviewSubtab==='notes'?reviewedBooks.find(({book})=>book.id===reviewBookId)?.book:undefined;
 const scoped=useMemo(()=>filterBook?notesForBook(filterBook.id,reviews,favorites,unitMap):{reviews,favorites},
  [filterBook,reviews,favorites,unitMap]);
 const [exporting,setExporting]=useState(false);
 const exportNotes=async(format:'md'|'zip'|'json')=>{
  setExporting(true);
  try{
   if(format==='json'){
    const all=scoped.reviews.map(review=>{
     const unit=unitMap.get(review.unitId);
     return {review,unit,book:unit&&bookMap.get(unit.bookId)};
    });
    saveDownload(t("断章取义-我的书评.json"),JSON.stringify({exportedAt:new Date().toISOString(),reviews:all},null,2),'application/json');
    return;
   }
   const groups=groupNotes(includeBoth||reviewSubtab==='notes'?scoped.reviews:[],includeBoth||reviewSubtab==='likes'?scoped.favorites:[],unitMap,bookMap);
   const name=includeBoth?t("阅读笔记"):reviewSubtab==='notes'?t("我的书评"):t("我的喜欢");
   if(format==='zip')saveDownload(appName+'-'+name+'.zip',await notesZip(groups),'application/zip');
   else saveDownload(appName+'-'+name+'.md','# '+name+'\n\n'+notesMarkdown(groups),'text/markdown;charset=utf-8');
  }catch{setNotice(t("导出失败，请重试。"));}
  finally{setExporting(false);}
 };
 const emptyExport=includeBoth?!reviews.length&&!favorites.length:reviewSubtab==='notes'?!reviews.length:!favorites.length;
 const anonymousButton=<button className="source-toggle" title={anonymous?t("显示作者和书名"):t("切换到匿名阅读")} aria-pressed={anonymous} onClick={()=>{setAnonymous(v=>!v);setRevealed([]);}}>
  {anonymous?<EyeOff size={16}/>:<Eye size={16}/>}{anonymous?t("匿名中"):tab==='feed'?t("匿名阅读"):t("显示作者")}
 </button>;
 const preferences=<section className="preferences">
  <div className="feed-options">
   {tab==='feed'&&<fieldset className="random-options">
    <legend>{t("随机方式")}</legend>
    {(Object.keys(modes) as RandomStyle[]).map(mode=><label key={mode}>
     <input type="radio" name="random-style" checked={randomStyle===mode} onChange={()=>setRandomStyle(mode)}/>
     <span><strong>{t(modes[mode][0])}</strong><small>{t(modes[mode][1])}</small></span>
    </label>)}
    <p>{t("从下一次抽取生效。每本书里的片段尽量读完一轮再重复。")}</p>
   </fieldset>}
   {tab==='echo'&&anonymousButton}
  </div>
  <div className="preference-heading"><strong>{t("参与阅读的书 ·")} {enabledBooks.length} / {books.length}</strong><button className="outline" onClick={()=>setEnabled([])}>{t("全选")}</button></div>
  <div className="book-filters">{books.map(b=><label key={b.id}><input type="checkbox" checked={!enabled.includes(b.id)} onChange={()=>setEnabled(v=>v.includes(b.id)?v.filter(x=>x!==b.id):[...v,b.id])}/>{b.title}</label>)}</div>
 </section>;
 const [,themeLabel,ThemeIcon]=themeOptions.find(([value])=>value===theme)??themeOptions[0];
 useEffect(()=>{
  if(!themeMenuOpen)return;
  const dismiss=(e:PointerEvent)=>{if(!(e.target as Element).closest('.theme-picker'))setThemeMenuOpen(false);};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setThemeMenuOpen(false);};
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('keydown',escape);
  return ()=>{
   document.removeEventListener('pointerdown',dismiss);
   document.removeEventListener('keydown',escape);
  };
 },[themeMenuOpen]);
 const chooseTheme=(next:Theme)=>{setTheme(next);setThemeMenuOpen(false);};
 const renderThemePicker=(placement:'sidebar'|'mobile')=><div className={`theme-picker ${placement}`}>
  <button className="theme-switch" onClick={()=>setThemeMenuOpen(open=>!open)} aria-haspopup="menu" aria-expanded={themeMenuOpen} aria-label={`${t("主题")} · ${t(themeLabel)}`} title={`${t("主题")} · ${t(themeLabel)}`}><ThemeIcon size={18}/><span>{placement==='sidebar'?`${t("主题")} · ${t(themeLabel)}`:t("主题")}</span><ChevronDown size={14}/></button>
  {themeMenuOpen&&<div className="theme-menu" role="menu" aria-label={t("选择主题")}>{themeOptions.map(([value,label,Icon])=><button key={value} role="menuitemradio" aria-checked={theme===value} className={theme===value?'selected':''} onClick={()=>chooseTheme(value)}><span className="theme-sample" data-theme={value} aria-hidden="true"><Icon size={15}/></span><span>{t(label)}</span>{theme===value&&<span className="theme-check">✓</span>}</button>)}</div>}
 </div>;
 const filePicker=<>
  <input type="file" hidden ref={uploadRef} multiple accept=".epub,application/epub+zip" onChange={e=>{
   const files=Array.from(e.target.files??[]);e.target.value='';void onImport(files);
  }}/>
  <input type="file" hidden ref={linkRef} accept=".epub,application/epub+zip" onChange={e=>{
   const file=e.target.files?.[0],id=relinkId.current;e.target.value='';relinkId.current=null;
   if(file&&id)void onImport([file],id);
  }}/>
 </>;
 const favoriteList=()=>favorites.map(item=>{
  if('unitId' in item){
   const unit=unitMap.get(item.unitId);
   return unit&&<div className="liked-item" key={unit.id}>{card(unit,'liked-'+unit.id)}</div>;
  }
  const m=item.mark,book=bookMap.get(m.bookId);
  if(!book)return null;
  const read=()=>openReader(book.id,undefined,m.id);
  return <article className="post" key={'excerpt-'+m.id}>
   <div className="avatar" aria-hidden="true"><Cover book={book} compact/></div>
   <div className="post-main">
    <div className="post-identity"><strong>{author(book?.author)}</strong></div>
    <div className="post-text" role="link" tabIndex={0} onClick={()=>{if(window.getSelection()?.isCollapsed!==false)read();}} onKeyDown={e=>{if(e.key==='Enter')read();}}>{m.text}</div>
    <div className="book-line"><BookOpen size={13}/>《{book.title}》 · {m.title}</div>
    <div className="post-actions">
     <button className="liked" aria-label={t("取消喜欢")} onClick={()=>void db.marks.delete(m.id).catch(()=>setNotice(t("取消喜欢失败")))}><Heart size={18} fill="currentColor"/>{t("已喜欢")}</button>
     <button onClick={read}><BookOpen size={18}/>{t("查看原文")}</button>
     <button onClick={()=>openEcho(m.text)}><Compass size={18}/>{t("回声")}</button>
    </div>
   </div>
  </article>;
 });
 const toast=notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')} aria-label={t("关闭消息")}><X size={15}/></button></div>;
 const openBook=reader&&reading?(
  <Reader key={reading.id+String(reading.original)} book={reading} units={allUnits} target={reader} initial={progress.get(reader.id)}
   update={updateProgress} echo={openEcho} relink={()=>linkFile(reader.id)}
   review={async(unit,quote,body)=>{
    await db.reviews.put({id:crypto.randomUUID(),unitId:unit.id,quote,body,createdAt:Date.now(),updatedAt:Date.now()});
    setReviews(await db.reviews.toArray());
   }}
   themes={themeOptions.map(([value,label,Icon])=><button key={value} aria-pressed={theme===value} onClick={()=>chooseTheme(value)}><span className="theme-sample" data-theme={value} aria-hidden="true"><Icon size={15}/></span>{t(label)}</button>)}/>
 ):null;
 const resume=started.length>0&&<Resume book={started[0]} p={progress.get(started[0].id)!} open={()=>openReader(started[0].id)}/>;
 const exportLibrary=async()=>{
  try{saveDownload(t("断章取义-完整备份.json"),JSON.stringify(await backup()),'application/json');}
  catch{setNotice(t("备份失败，请检查浏览器可用内存和存储空间"));}
 };
 const [deleting,setDeleting]=useState<Book|null>(null);
 const pendingNotes=deleting&&notesForBook(deleting.id,reviews,favorites,unitMap);
 const recentList=<RecentEchoes items={recent} open={(s,id)=>openEcho(s,id,[])} clear={async()=>{
  if(confirm(t("清空最近探索记录？"))){await db.explorations.clear();setRecent([]);}
 }}/>;
 return <div className={openBook?'layout book-open':'layout'}>
  <aside className="sidebar"><div className="sidebar-inner"><button className="wordmark" onClick={()=>changeTab('feed')} aria-label={t("断章取义 首页")}><span className="logo-mark">R</span><span>{appName}</span></button>
    <nav className="left-nav" aria-label={t("主导航")}>
     <Nav selected={tab==='feed'} label={t("片段漫游")} icon={<Mail/>} onClick={()=>changeTab('feed')}/>
     <Nav selected={tab==='chapter'} label={t("盲读章节")} icon={<ClosedBook/>} onClick={()=>changeTab('chapter')}/>
     <Nav selected={tab==='echo'} label={t("文字回声")} icon={<Compass/>} onClick={()=>changeTab('echo')}/>
     <Nav selected={tab==='reading'} label={t("读整本")} icon={<BookOpen/>} onClick={()=>changeTab('reading')}/>
     <hr/>
     <Nav selected={tab==='library'} label={t("我的书架")} icon={<LibraryBig/>} onClick={()=>changeTab('library')}/>
     <Nav selected={tab==='reviews'&&reviewSubtab==='likes'} label={t("我的喜欢")} icon={<Heart/>} onClick={()=>{setReviewSubtab('likes');changeTab('reviews');}}/>
     <Nav selected={tab==='reviews'&&reviewSubtab==='notes'} label={t("我的书评")} icon={<MessageCircle/>} onClick={()=>{setReviewSubtab('notes');changeTab('reviews');}}/>
    </nav>
   {books.length>0&&<button className="side-compose" onClick={()=>void refreshFeed()} disabled={!pool.length||busy}><Shuffle size={18}/> {t("给我一点文字")}</button>}
  <div className="sidebar-foot"><LanguageSwitch/>{renderThemePicker('sidebar')}<small>{t("仅供个人使用 · Local-first")}</small></div>
  </div></aside>
  {openBook??<>
    <main className="timeline">{detail?<><header className="sticky-head detail-head">
    <button aria-label={t("返回")} onClick={()=>history.back()}><ArrowLeft size={21}/></button><strong>{detail.kind==='chapter'?t("章节详情"):t("片段详情")}</strong>
   </header>
   <button className="read-source" onClick={()=>openReader(detail.bookId,detail.id)}><BookOpen size={16}/>{t("阅读原文")} <ArrowRight size={14}/></button>
   {card(detail,'detail-'+detail.id)}
   <section id="reviews" className="thread">
    <div className="thread-heading"><h2>{t("书评")} <small>{comments.length}</small></h2><button className="pill primary" onClick={()=>{setEditing(null);setDraft('');setReviewOpen(v=>!v);}}><MessageCircle size={15}/>{reviewOpen?t("收起"):t("写书评")}</button></div>
    {reviewOpen&&!editing&&reviewEditor(detail)}
    {comments.map(r=><article key={r.id} className="comment">
    <div className="review-top"><strong>{t("你自己")}</strong><time>{textDate(r.createdAt)}</time></div>
     {r.quote&&<div className="review-quote">{r.quote}</div>}
     {editing===r.id?reviewEditor(detail):<><p className="review-body">{r.body}</p>
     <div className="review-footer"><button onClick={()=>{setEditing(r.id);setReviewOpen(true);setDraft(r.body);}}>{t("编辑")}</button>
      <button className="danger" onClick={()=>void removeReview(r)}>{t("删除")}</button></div></>}
    </article>)}
   </section>
   <section id="echoes" className="thread">
    <h2><Compass size={18}/>{t("文字回声")}</h2>
    {related.map(u=>card(u,'related-'+u.id))}
    {!related.length&&<p>{t("书架里暂时没有相似的片段。")}</p>}
   </section>
  </>:<>
   <header className="sticky-head">
    {tab==='echo'&&echo&&history.state?.fromEchoLink&&<button className="back-echo" aria-label={t("返回")} onClick={()=>history.back()}><ArrowLeft size={20}/></button>}
    <strong>{tab==='reading'?t("读整本"):tab==='feed'?t("片段漫游"):tab==='echo'?t("文字回声"):tab==='chapter'?t("盲读章节"):tab==='reviews'?(reviewSubtab==='likes'?t("我的喜欢"):t("我的书评")):t("我的书架")}</strong>
    <div className="head-actions">
     {(tab==='chapter'||tab==='feed')&&anonymousButton}
     {tab==='feed'&&<button aria-label={t("搜索片段")} aria-expanded={searchOpen} onClick={()=>{window.scrollTo({top:0,behavior:'instant'});setSearchOpen(v=>!v);setQuery('');setFiltersOpen(false);}}><Search size={19}/></button>}
     {['feed','chapter','echo'].includes(tab)&&<button aria-label={t("阅读偏好")} aria-expanded={filtersOpen} onClick={()=>{setFiltersOpen(v=>!v);window.scrollTo({top:0,behavior:'instant'});}}><SlidersHorizontal size={19}/></button>}
     <LanguageSwitch/>{renderThemePicker('mobile')}
    </div>
   </header>
   {(tab==='library'||tab==='reviews')&&<div className="personal-nav">
    <button aria-pressed={tab==='library'} onClick={()=>changeTab('library')}>{t("书架")}</button>
    <button aria-pressed={tab==='reviews'&&reviewSubtab==='likes'} onClick={()=>{setReviewSubtab('likes');changeTab('reviews');}}>{english?"Likes":"喜欢"}</button>
    <button aria-pressed={tab==='reviews'&&reviewSubtab==='notes'} onClick={()=>{setReviewSubtab('notes');changeTab('reviews');}}>{t("书评")}</button>
   </div>}
   {filtersOpen&&preferences}
   {tab==='reading'&&(started.length?<div className="reading-home">{resume}{started.length>1&&<Shelf books={started.slice(1)} progress={progress} open={openReader}/>}</div>:
    <Empty icon={<BookOpen size={30}/>} title={t("从一本书开始")} text={t("从书架打开一本书，或从片段和盲读进入原文。下次可以从这里接着读。")} action={t("去书架选书")} onClick={()=>changeTab('library')}/>)}
   {tab==='echo'&&!!trail.length&&<nav className="echo-trail" aria-label={t("回声路径")}>
    {trail.map((v,i)=><button key={i} onClick={()=>openEcho(v.seed,v.exclude,trail.slice(0,i))}><span>{v.seed}</span><ArrowRight size={14}/></button>)}
    <strong>{t("当前")}</strong>
   </nav>}

   {tab==='echo'&&(pool.length?<EchoPage key={JSON.stringify(echo)} pool={pool} echo={echo} source={source}
    sourceLabel={source&&!(source.kind==='chapter'?blindAnonymous:feedAnonymous)?author(lookup(source)?.author)+' · '+lookup(source)?.title:undefined}
    open={openEcho} clear={()=>changeTab('echo')} renderPost={card}/>:null)}
   {tab==='echo'&&!echo&&recent.length>0&&<div className="recent-mobile">{recentList}</div>}
   {tab==='chapter'&&chapter&&<ChapterView chapter={chapter} book={lookup(chapter)} ordered={ordered}
    hidden={blindHidden} reveal={()=>setBlindRevealed([chapter.id])}
    liked={likedSet.has(chapter.id)} count={counts.get(chapter.id)??0} canShuffle={chapterPool.length>1}
    read={i=>{
     const lines=fragments.filter(u=>u.bookId===chapter.bookId&&u.sourceHref===chapter.sourceHref&&u.startBlock>=chapter.startBlock&&u.endBlock<=chapter.endBlock).sort((a,b)=>a.startBlock-b.startBlock);
     openReader(chapter.bookId,lines[i]?.id??chapter.id);
    }} navigate={navigateChapter} shuffle={chooseChapter} like={()=>void toggleLike(chapter)}
    review={()=>openDetail(chapter,'reviews')} echo={()=>openEcho(chapter.text,chapter.id)} select={()=>onSelect(chapter)}/>}
   {((tab==='chapter'&&!chapter)||(tab==='echo'&&!pool.length)||(tab==='feed'&&!pool.length&&books.length>0))&&
    (books.length&&!enabledBooks.length?<Empty icon={<BookOpen/>} title={t("还没有选择书籍")} text={t("选择参与阅读的书，或重新启用全部书籍。")} action={t("启用全部书籍")} onClick={()=>setEnabled([])}/>:
    <Empty icon={<LibraryBig/>} title={tab==='chapter'?t("还没有可读章节"):t("还没有可用的片段")} text={t("导入 EPUB 后就可以开始阅读。")} action={t("导入 EPUB")} onClick={pickBooks}/>)}
   {tab==='feed'&&<>
    {searchOpen&&<div className="search-holder"><Search size={16}/><input autoFocus aria-label={t("搜索个人书库")} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){setSearchOpen(false);setQuery('');}}} placeholder={t("搜索书架里的原文…")}/><button aria-label={t("关闭搜索")} onClick={()=>{setSearchOpen(false);setQuery('');}}><X size={16}/></button></div>}
    {books.length>0&&!query.trim()&&<div className="toolbar tool-row">
     <button className="refresh" onClick={()=>void refreshFeed()} disabled={busy||!pool.length}><RefreshCw size={16}/>{t("刷新")}{drawable.length?` ${Math.min(drawable.length,REFRESH_SIZE)}${t(" 条")}`:''}</button>
     <button className="import-more" disabled={busy} onClick={pickBooks}><BookPlus size={16}/>{busy?t("导入中"):t("导入书籍")}</button>
     <button className="book-scope" onClick={()=>setFiltersOpen(v=>!v)} aria-expanded={filtersOpen}>
      {enabledBooks.length===books.length?t("全部书籍"):english&&enabledBooks.length===1?"1 book":enabledBooks.length+t(" 本书")}<ChevronDown size={14}/>
     </button>
    </div>}
    {pool.length>0&&!query.trim()&&!filtersOpen&&enabledBooks.length===books.length&&<MoreBooks busy={busy} pick={pickBooks} anonymous={feedAnonymous} authors={guessing.authors.length}/>}
    {query.trim()?<>
     <div className="results-banner"><h2>{t("原文匹配 ·")} {matches.length===50?t("前 50 条"):matches.length+t(" 条")}</h2></div>
     {matches.map(u=>card(u,'result-'+u.id))}
     {!matches.length&&<p className="no-results">{t("没有找到原文。换个词试试。")}</p>}
    </>:!pool.length&&books.length?null:
   !pool.length?(ready&&<FirstBook busy={busy} pick={pickBooks} drop={files=>void onImport(files)} anonymous={feedAnonymous}/>):
   <>{boundary&&<div className="refresh-summary" role="status"><span>{t("顶部新增")} {boundary.count} {t("条")}</span><button onClick={resumeReading}>{t("回到上次读到的地方")} <ArrowDown size={14}/></button></div>}
   {feedItems.map(post=>{
    const unit=unitMap.get(post.unitId)!;
    return <Fragment key={post.id}>
     {post.id===boundary?.boundary&&<div className="divider">{t("以上为本次刷新")}{post.id===boundary.anchor?t(" · 上次读到这里"):''}</div>}
     {post.id===boundary?.anchor&&post.id!==boundary.boundary&&<div className="divider">{t("上次读到这里")}</div>}
     {card(unit,post.id,post.id)}
    </Fragment>;
   })}<div className="load-more" ref={bottomRef}><button onClick={()=>void generate('older',6)}><ArrowDown size={16}/> {t("继续往下读旧片段")}</button><small>{t("刷新只在顶部增加新内容，不删除你读过的片段")}</small></div></>}
  </>}

  {tab==='reviews'&&<><div className="reviews-header"><div><h2>{t("写给文字的回信")}</h2><p>{t("这些评论不会发布到互联网。它们只属于你。")}</p></div></div>
   <div className="feed-tabs"><button className={reviewSubtab==='notes'?'current':''} onClick={()=>setReviewSubtab('notes')}>{t("我的书评 ·")} {reviews.length}</button><button className={reviewSubtab==='likes'?'current':''} onClick={()=>setReviewSubtab('likes')}>{t("喜欢的文字 ·")} {favorites.length}</button></div>
   {reviewSubtab==='notes'&&reviewedBooks.length>0&&<div className="review-filter">
    <label htmlFor="review-book">{t("按书筛选")}</label>
    <select id="review-book" value={filterBook?.id??''} onChange={e=>setReviewBookId(e.target.value)}>
     <option value="">{t("全部书籍（")}{reviews.length}{english?")":"）"}</option>
     {reviewedBooks.map(({book,count})=><option key={book.id} value={book.id}>{book.title} · {author(book.author)} ({count})</option>)}
    </select>
    {filterBook&&<button onClick={()=>setReviewBookId('')}>{t("全部书籍")}</button>}
   </div>}
   <details className="note-export">
    <summary><Download size={16}/>{t("导出笔记")}</summary>
    <label><input type="checkbox" checked={includeBoth} onChange={e=>setIncludeBoth(e.target.checked)}/>{t("同时导出书评和喜欢")}</label>
    <p>{filterBook&&(english?`“${filterBook.title}” only · `:`仅《${filterBook.title}》 · `)}{includeBoth?t("书评和喜欢"):reviewSubtab==='notes'?t("仅我的书评"):t("仅我的喜欢")} {t("· 导出文件包含书名和作者，匿名阅读时也会显示。")}</p>
    <div className="export-actions">
     <button disabled={exporting||emptyExport} onClick={()=>void exportNotes('md')}>{t("合为一篇 (.md)")}</button>
     <button disabled={exporting||emptyExport} onClick={()=>void exportNotes('zip')}>{t("每本书一篇 (.zip)")}</button>
     {reviewSubtab==='notes'&&!includeBoth&&<button disabled={exporting||!reviews.length} onClick={()=>void exportNotes('json')}>{t("书评 JSON")}</button>}
    </div>
    <p>{t("Notion 和 Obsidian 都支持 Markdown。按书导出时，Notion 可直接导入 ZIP，Obsidian 可解压后拖入笔记库。")}</p>
   </details>
   {reviewSubtab==='notes'?(reviews.length?[...scoped.reviews].sort((a,b)=>b.createdAt-a.createdAt).map(r=>{const u=unitMap.get(r.unitId),b=u&&lookup(u);return <article className="review-item" key={r.id}><div className="review-top"><strong>{b?.title||t("已删除的书籍")}</strong><time>{textDate(r.createdAt)}</time></div><div className="review-quote">{r.quote||u?.text.slice(0,180)||t("原文已删除")}{!r.quote&&u&&u.text.length>180?'…':''}</div>{editing===r.id?<div className="composer"><textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={5}/><div className="composer-bottom"><button onClick={()=>setEditing(null)}>{t("取消")}</button><button className="pill primary" onClick={()=>{if(u)void submitReview(u);else setNotice(t("原文已删除，无法编辑"));}}>{t("保存修改")}</button></div></div>:<p className="review-body">{r.body}</p>}<div className="review-footer"><button onClick={()=>{if(u)openDetail(u);}}>{t("查看原文")}</button><button onClick={()=>{setEditing(r.id);setDraft(r.body);}}>{t("编辑")}</button><button className="danger" onClick={()=>void removeReview(r)}><Trash2 size={15}/> {t("删除")}</button></div></article>;}):<Empty icon={<MessageCircle/>} title={t("还没有书评")} text={t("读到让你停下来的段落，就像在社交软件下留言那样写下想法。")} action={t("打开片段漫游")} onClick={()=>changeTab('feed')}/>):(favorites.length?favoriteList():<Empty icon={<Heart/>} title={t("还没有喜欢的文字")} text={t("你点过喜欢的段落，会在这里重新出现。")} action={t("打开片段漫游")} onClick={()=>changeTab('feed')}/>)}</>}
  {tab==='library'&&<><div className="library-head"><div><h2>{t("你的书架")}</h2><p>{t("导入无 DRM 的 EPUB，点击封面开始阅读。")}</p></div><button className="pill primary" disabled={busy} onClick={pickBooks}><Upload size={17}/> {busy?t("导入中"):t("导入 EPUB")}</button></div><div className="library-actions"><button onClick={exportLibrary}><Download size={16}/> {t("备份全部数据")}</button><button onClick={()=>restoreRef.current?.click()}>{t("恢复「断章取义」备份")}</button></div>{!books.length?<Empty icon={<LibraryBig/>} title={t("一本书，也可以开始")} text={t("像卡夫卡日记、加缪手记和碎片化散文都可以直接导入。目录、脚注和页码会尽量过滤。")} action={t("选择 EPUB")} onClick={pickBooks}/>:<Shelf books={books} progress={progress} open={openReader} remove={setDeleting} link={linkFile}/>}
   <div className="library-note"><strong>{t("关于本地存储")}</strong><p>{t("原书、进度、书签、喜欢、回声历史和书评保存在浏览器的 IndexedDB。换手机、清除网站数据或切换浏览器都可能丢失记录。建议定期备份；恢复备份将替换当前「断章取义」数据。")}</p></div></>}
  </>}
  <div className="mobile-spacer"/>
  </main>
  <aside className="right-rail"><div className="rail-inner">
   {detail?<div className="rail-card soft">
    <h3>{anonymous?t("原文阅读"):lookup(detail)?.title}</h3>
    <button onClick={()=>openReader(detail.bookId,detail.id)}>{t("从此处阅读")} <ArrowRight size={16}/></button>
    <button onClick={()=>openDetail(detail,'reviews')}>{t("书评 ·")} {comments.length}<MessageCircle size={16}/></button>
    <button onClick={()=>openEcho(detail.text,detail.id)}>{t("寻找回声")} <Compass size={16}/></button>
   </div>:tab==='chapter'&&chapter?<div className="rail-card soft chapter-rail">
    <h3>{blindHidden?t("匿名盲读"):lookup(chapter)?.title}</h3>
    <button onClick={()=>openReader(chapter.bookId,chapter.id)}>{t("从本章开始阅读")} <ArrowRight size={16}/></button>
    <details key={chapter.id+String(blindHidden)}>
     <summary>{t("章节进度与目录")} <ChevronDown size={16}/></summary>
     <p>{t("当前第")} {ordered.findIndex(c=>c.id===chapter.id)+1} {t("节，共")} {ordered.length} {t("节")}</p>
     {ordered.map((c,i)=><button key={c.id} aria-current={c.id===chapter.id?'page':undefined} onClick={()=>navigateChapter(c)}>
      {blindHidden?t("第 ")+(i+1)+t(" 节"):(i+1)+'　'+c.title}
     </button>)}
    </details>
   </div>:tab==='echo'?recentList:tab==='library'||tab==='reading'?<div className="rail-card soft">
    <h3>{t("阅读概览")}</h3>
    <div className="rail-stats"><div><strong>{books.length}</strong><span>{t("藏书")}</span></div><div><strong>{started.length}</strong><span>{t("已打开")}</span></div><div><strong>{reviews.length}</strong><span>{t("书评")}</span></div></div>
    <button onClick={()=>changeTab(tab==='reading'?'library':'reading')}>{tab==='reading'?t("全部藏书"):t("最近阅读")}<ArrowRight size={16}/></button>
    <button disabled={busy} onClick={pickBooks}><Upload size={15}/>{t("导入 EPUB")}</button>
    <button onClick={()=>void exportLibrary()}><Download size={15}/>{t("备份全部数据")}</button>
   </div>:<>
    {tab==='feed'&&<FeedOverview books={books.length} fragments={fragments.length} reviews={reviews.length} likes={favorites.length}
     anonymous={feedAnonymous} start={()=>{setFeedRevealed([]);setFeedAnonymous(true);}}
     library={()=>changeTab('library')} notes={()=>{setReviewSubtab('notes');changeTab('reviews');}}
     favorites={()=>{setReviewSubtab('likes');changeTab('reviews');}}/>}
    {resume||(tab!=='feed'&&<div className="rail-card soft"><h3>{t("从书架开始")}</h3><button onClick={()=>changeTab('library')}>{t("我的书架 ·")} {books.length} {t("本")}<ArrowRight size={15}/></button></div>)}
    <RecentEchoes items={recent.slice(0,5)} open={(s,id)=>openEcho(s,id,[])}/>
   </>}
  </div></aside>
  </>}
    <nav className="mobile-nav"><button className={tab==='feed'?'active':''} onClick={()=>changeTab('feed')}><Mail size={21}/><span>{t("片段漫游")}</span></button><button className={tab==='chapter'?'active':''} onClick={()=>changeTab('chapter')}><ClosedBook size={21}/><span>{t("盲读")}</span></button><button className={tab==='echo'?'active':''} onClick={()=>changeTab('echo')}><Compass size={21}/><span>{t("回声")}</span></button><button className={tab==='reading'?'active':''} onClick={()=>changeTab('reading')}><BookOpen size={21}/><span>{t("读整本")}</span></button><button className={tab==='library'||tab==='reviews'?'active':''} onClick={()=>changeTab('library')}><LibraryBig size={21}/><span>{t("我的")}</span></button></nav>
  {selected&&<div className="selection-dock"><span>“{selected.slice(0,27)}{selected.length>27?'…':''}”</span><button onClick={()=>openEcho(selected,selectionUnit)}>{t("寻找回声")} <ArrowRight size={15}/></button><button aria-label={t("关闭")} onClick={()=>setSelected('')}><X size={15}/></button></div>}
  {toast}{filePicker}
  {deleting&&pendingNotes&&<DeleteBookDialog book={deleting} reviews={pendingNotes.reviews.length} favorites={pendingNotes.favorites.length}
   cancel={()=>setDeleting(null)}
   backup={()=>{
    const groups=groupNotes(pendingNotes.reviews,pendingNotes.favorites,unitMap,bookMap);
    saveDownload(t("断章取义-本书笔记.md"),notesMarkdown(groups,'#'),'text/markdown;charset=utf-8');
   }}
   remove={async()=>{
    await removeBook(deleting.id);
    setDeleting(null);
    await refreshData();
    setNotice(t("已删除书籍及其相关记录"));
   }}/>}
  <input type="file" hidden ref={restoreRef} accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f&&confirm(t("恢复备份将替换本机所有藏书、进度和笔记，确认继续？")))void (async()=>{try{await restore(JSON.parse(await f.text()),t);await refreshData();setNotice(t("备份恢复完成"));}catch(err){setNotice(english?`Restore failed · ${String(err)}`:`恢复失败：${String(err)}`)}finally{if(restoreRef.current)restoreRef.current.value='';}})();}}/>
 </div>;
}
function Nav({selected,label,icon,onClick}:{selected:boolean;label:string;icon:ReactNode;onClick:()=>void}){return <button aria-label={label} title={label} aria-current={selected?"page":undefined} className={`nav-link ${selected?'active':''}`} onClick={onClick}>{icon}<span>{label}</span></button>;}
function Empty({icon,title,text,action,onClick}:{icon:ReactNode;title:string;text:string;action:string;onClick:()=>void}){return <div className="empty"><div className="empty-icon">{icon}</div><h2>{title}</h2><p>{text}</p><button className="pill primary" onClick={onClick}>{action}</button></div>;}
