import {useState} from 'react';
import {ArrowRight,Check,Dices,EyeOff,MailOpen} from 'lucide-react';
import {choicesFor,questionFor} from '../lib/guess';
import type {guessPool} from '../lib/guess';
import type {Book} from '../lib/types';
import {Cover} from '../Shelf';

type Props={
 book:Book; title:string; pool:ReturnType<typeof guessPool>;
 revealed:boolean; toggle:()=>void; read:()=>void;
};

export function Signature({book,title,pool,revealed,toggle,read}:Props){
 const question=questionFor(book,pool);
 const [choices,setChoices]=useState<string[]>([]);
 const [guess,setGuess]=useState('');
 const playing=question&&choices.length>0;
 const choose=(answer:string)=>{
  setGuess(answer);setChoices([]);toggle();
 };
 return <div className="signature">
  {revealed?<div className="signed">
   <div role="status">
    {guess&&<div className="guess-result">{guess===question?.answer?<><Check size={15}/>猜对了！</>:'你猜的是「'+guess+'」'}</div>}
    <button className="signed-book" onClick={read}>
     <Cover book={book}/>
     <span><strong>{book.author} · 《{book.title}》</strong><small>{title}</small></span>
     <ArrowRight size={16}/>
    </button>
   </div>
   <button className="hide-signature" onClick={()=>choose('')}><EyeOff size={15}/>隐藏出处</button>
  </div>:<>
   <div className="signature-strip">
    {question&&<button className="guess-button" aria-expanded={!!playing} onClick={()=>setChoices(playing?[]:choicesFor(question))}>
     <Dices size={17}/>{playing?'收起选项':question.label}
    </button>}
    <span aria-hidden="true"/>
    <button className="unseal" onClick={()=>choose('')}><MailOpen size={16}/>揭晓出处</button>
   </div>
   {playing&&<div className="guess-choices" role="group" aria-label={question.label}>
    {choices.map(option=><button key={option} onClick={()=>choose(option)}>{option}</button>)}
   </div>}
  </>}
 </div>;
}
