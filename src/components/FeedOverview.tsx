import {BookOpen,Feather,Heart,MessageCircle,Quote} from 'lucide-react';

type Props={
 books:number;fragments:number;reviews:number;likes:number;
 anonymous:boolean;start:()=>void;library:()=>void;notes:()=>void;favorites:()=>void;
};

export function FeedOverview({books,fragments,reviews,likes,anonymous,start,library,notes,favorites}:Props){
 const stats=[
  {label:'片段',count:fragments,icon:Quote},
  {label:'藏书',count:books,icon:BookOpen,go:library},
  {label:'书评',count:reviews,icon:MessageCircle,go:notes},
  {label:'喜欢',count:likes,icon:Heart,go:favorites}
 ];
 return <section className="rail-card feed-overview">
  <div className="overview-intro">
   <div className="ink-stamp" aria-hidden="true"><Feather size={33} strokeWidth={1.3}/></div>
   <small>断章取义</small>
   <h2>{anonymous?'认得这支笔吗？':'让书重新遇见你。'}</h2>
   <p>{anonymous?'先读一段，再揭晓出处。即使不知道是谁写的，你还会喜欢它吗？':'把书架上的书打散，随机读一段。也许今天，你会在旧书里读出新意。'}</p>
   {!anonymous&&books>0&&<button className="try-anonymous" onClick={start}>试试匿名阅读 <span>→</span></button>}
  </div>
  <div className="collection-stats">
   {stats.map(({label,count,icon:Icon,go})=>{
    const content=<><span><Icon size={14}/>{label}</span><strong>{count.toLocaleString('zh-CN')}</strong></>;
    return go?<button key={label} onClick={go}>{content}</button>:<div key={label}>{content}</div>;
   })}
  </div>
 </section>;
}
