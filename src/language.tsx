import {createContext,useContext,useLayoutEffect,useState,type ReactNode} from 'react';
import {Languages} from 'lucide-react';
import {englishMessages} from './messages';

type Locale='zh-CN'|'en';
const Language=createContext<{locale:Locale;appName:string;switchLanguage:()=>void}|null>(null);

export function LanguageProvider({children}:{children:ReactNode}){
 const [locale,setLocale]=useState<Locale>(()=>{
  try{return localStorage.getItem('lr-language')==='en'?'en':'zh-CN';}
  catch{return 'zh-CN';}
 });
 const appName=locale==='en'?englishMessages['断章取义']:'断章取义';
 useLayoutEffect(()=>{
  document.documentElement.lang=locale;
  document.title=appName;
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content',appName);
  try{localStorage.setItem('lr-language',locale);}catch{/* Session only */}
 },[locale,appName]);
 const switchLanguage=()=>setLocale(value=>value==='en'?'zh-CN':'en');
 return <Language.Provider value={{locale,appName,switchLanguage}}>{children}</Language.Provider>;
}

export function useLanguage(){
 const context=useContext(Language);
 if(!context)throw Error('Missing LanguageProvider');
 const english=context.locale==='en';
 const t=(key:keyof typeof englishMessages)=>english?englishMessages[key]:key;
 const author=(name?:string)=>!name||name==='未知作者'?t('未知作者'):name;
 return {...context,english,t,author};
}

export function LanguageSwitch(){
 const {english,switchLanguage}=useLanguage();
 const target=english?'中文':'English';
 return <button className="language-switch" onClick={switchLanguage} lang={english?'zh-CN':'en'}
  title={target} aria-label={english?'切换到中文':'Switch to English'}>
  <Languages size={18}/><span>{target}</span><b>{english?'中文':'EN'}</b>
 </button>;
}
