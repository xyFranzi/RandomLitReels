import {useLanguage} from '../language';
import {useEffect,useRef,useState} from 'react';
import {Download,Trash2} from 'lucide-react';
import type {Book} from '../lib/types';

type Props={
 book:Book;reviews:number;favorites:number;
 backup:()=>void;remove:()=>Promise<void>;cancel:()=>void;
};

export function DeleteBookDialog({book,reviews,favorites,backup,remove,cancel}:Props){
 const {t,english}=useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 useEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  return ()=>el.close();
 },[]);
 const download=()=>{
  try{backup();setMessage(t("已发起下载，请在删除前确认文件已保存。"));}
  catch{setMessage(t("导出失败，请先取消删除并在书架备份全部数据。"));}
 };
 const confirmRemoval=async()=>{
  setBusy(true);
  try{await remove();}
  catch{setMessage(t("删除时出错，请刷新书架检查。"));setBusy(false);}
 };
 return <dialog ref={dialog} className="delete-book-dialog" aria-labelledby="delete-title" aria-describedby="delete-warning"
  onCancel={e=>{e.preventDefault();if(!busy)cancel();}}>
  <h2 id="delete-title">{t("删除《")}{book.title}{english?"”?":"》？"}</h2>
  <p id="delete-warning">{t("本书的全部笔记（")}{reviews} {t("条书评、")} {favorites} {t("条喜欢）、书签和阅读进度都会一并删除，无法撤销。请先备份笔记。")}</p>
  {reviews+favorites>0&&<button className="outline" disabled={busy} onClick={download}><Download size={16}/>{t("导出本书笔记 (.md)")}</button>}
  <p className="backup-hint" role="status">{message||t("如需保留书签和阅读进度，请取消并在书架选择「备份全部数据」。")}</p>
  <div>
   <button className="outline" disabled={busy} onClick={cancel}>{t("取消")}</button>
   <button className="pill" disabled={busy} onClick={()=>void confirmRemoval()}><Trash2 size={15}/>{busy?t("正在删除…"):t("确认删除")}</button>
  </div>
 </dialog>;
}
