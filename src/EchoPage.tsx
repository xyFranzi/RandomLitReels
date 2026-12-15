import {useLanguage} from './language';
import {useMemo,useState} from 'react';
import type {ReactNode} from 'react';
import {ArrowRight,Compass,Shuffle} from 'lucide-react';
import {findEchoes,sharedWords} from './lib/fragments';
import type {ReadingUnit} from './lib/fragments';

export type EchoSeed={seed:string;exclude?:string};
type Props={
 pool:ReadingUnit[];
 echo:EchoSeed|null;
 source?:ReadingUnit;
 sourceLabel?:string;
 open:(seed:string,exclude?:string)=>void;
 clear:()=>void;
 renderPost:(unit:ReadingUnit,key:string)=>ReactNode;
};

export function EchoPage({pool,echo,source,sourceLabel,open,clear,renderPost}:Props){
 const {t}=useLanguage();
 const [scope,setScope]=useState<'all'|'other'|'same'>(()=>history.state?.scope??'all');
 const [input,setInput]=useState(echo&&!echo.exclude?echo.seed:'');
 const results=useMemo(()=>{
  if(!echo)return [];
  const candidates=!source||scope==='all'?pool:pool.filter(u=>(u.bookId===source.bookId)===(scope==='same'));
  return findEchoes(echo.seed,candidates,echo.exclude,32);
 },[pool,echo,scope,source]);
 const keywords=useMemo(()=>echo?sharedWords(echo.seed,results).filter(k=>k!==echo.seed):[],[echo,results]);
 const random=()=>{
  const choices=pool.filter(u=>u.id!==source?.id);
  const unit=choices[Math.floor(Math.random()*choices.length)];
  if(unit)open(unit.text,unit.id);
 };
 return <>
  <section className="echo-start">
   {!echo&&<><Compass size={32} strokeWidth={1.5}/><h2>{t("哪些文字，正在彼此呼应？")}</h2></>}
   <form onSubmit={e=>{e.preventDefault();if(input.trim())open(input.trim());}}>
    <input aria-label={t("回声起点")} placeholder={t("输入词语或一段文字")} value={input} onChange={e=>setInput(e.target.value)}/>
    <button className="pill primary" disabled={!input.trim()}>{t("寻找回声")} <ArrowRight size={15}/></button>
   </form>
   <div className="echo-tools">
    <button onClick={random} disabled={!pool.some(u=>u.id!==source?.id)}><Shuffle size={16}/>{t("随机一段")}</button>
    {echo&&<button onClick={clear}>{t("重新开始")}</button>}
   </div>
   {!echo&&<p>{t("从书架里找出用词相近的片段。阅读时也可以选中文字，直接从那里出发。")}</p>}
   {echo&&<blockquote><small>{t("从这里出发")}</small><p>{echo.seed}</p>{sourceLabel&&<footer>{sourceLabel}</footer>}</blockquote>}
   {keywords.length>0&&<div className="shared-words"><span>{t("共同用词")}</span>{keywords.map(k=><button key={k} onClick={()=>open(k)}>{k}</button>)}</div>}
  </section>
  {echo&&<>
   <div className="echo-results">
    <strong>{t("相关片段 ·")} {results.length}</strong>
    {source&&<select aria-label={t("回声范围")} value={scope} onChange={e=>{
      const next=e.target.value as typeof scope;
      history.replaceState({...history.state,scope:next},'');
      setScope(next);
     }}>
     <option value="all">{t("全部书籍")}</option><option value="other">{t("其他书籍")}</option><option value="same">{t("同一本书")}</option>
    </select>}
   </div>
   {results.map(u=>renderPost(u,'echo-'+u.id))}
   {!results.length&&<p className="no-results">{t("没有找到用词相近的片段，试试其他词或扩大范围。")}</p>}
  </>}
 </>;
}
