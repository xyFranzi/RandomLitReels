import {afterEach,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LanguageProvider,LanguageSwitch,useLanguage} from './language';
import {FirstBook} from './components/ImportGuide';

afterEach(()=>vi.unstubAllGlobals());

function AppName(){
 return <strong>{useLanguage().appName}</strong>;
}

it.each([
 [null,'导入 EPUB','Switch to English'],
 ['en','Import EPUB','切换到中文'],
 ['zh-CN','导入 EPUB','Switch to English']
])('renders the import screen with saved locale %s',(saved,label,target)=>{
 vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='lr-language'?saved:null});
 const html=renderToStaticMarkup(<LanguageProvider>
  <AppName/><LanguageSwitch/>
  <FirstBook anonymous busy={false} pick={()=>{}} drop={()=>{}}/>
 </LanguageProvider>);
 expect(html).toContain(saved==='en'?'RandomLitReels':'断章取义');
 expect(html).toContain(label);
 expect(html).toContain('aria-label="'+target+'"');
});
