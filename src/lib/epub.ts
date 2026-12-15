import type {Translate} from '../messages';
import type {Line,Page,Block,NavItem,ParsedBook,Section} from './types';
function parseXML(text:string,t:Translate):Document {const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw new Error(t('EPUB XML 不合法'));return doc;}
function all(doc:Document,tag:string):Element[]{return Array.from(doc.getElementsByTagName('*')).filter(e=>e.localName===tag);}
function resolve(base:string,rel:string):string {const parts=base.split('/').slice(0,-1);for(const component of decodeURIComponent(rel.split('#')[0]).split('/')){if(!component||component==='.')continue;if(component==='..')parts.pop();else parts.push(component);}return parts.join('/');}
function textOf(x:Element|undefined):string{return (x?.textContent||'').trim();}
function inertBody(source:string){
 const template=document.createElement('template');
 template.innerHTML=source;
 return template.content;
}
function target(base:string,href:string){
 const [path,id]=href.split('#');
 return (path?resolve(base,path):base)+(id?'#'+id:'');
}
export async function parseEpub(file:File,full=false,t:Translate=key=>key):Promise<ParsedBook>{
 const {default:JSZip}=await import('jszip');
 const zip=await JSZip.loadAsync(file);
 const read=async(path:string)=>{const entry=zip.file(path);if(!entry)throw new Error(t('EPUB 缺少 ')+path);return await entry.async('text');};
 const container=parseXML(await read('META-INF/container.xml'),t);
 const opfPath=all(container,'rootfile')[0]?.getAttribute('full-path');if(!opfPath)throw new Error(t('找不到 OPF'));
 const opf=parseXML(await read(opfPath),t);const meta=all(opf,'metadata')[0];
 const title=textOf(meta&&all(meta.ownerDocument,'title')[0])||file.name.replace(/\.epub$/i,'');
 const author=textOf(meta&&all(meta.ownerDocument,'creator')[0])||'未知作者';
 const manifest=new Map<string,{href:string,type:string}>();
 all(opf,'item').forEach(e=>{const id=e.getAttribute('id'),href=e.getAttribute('href');if(id&&href)manifest.set(id,{href:resolve(opfPath,href),type:e.getAttribute('media-type')||''});});
 const spine=all(opf,'itemref').map(e=>manifest.get(e.getAttribute('idref')||'')).filter((e):e is {href:string;type:string}=>Boolean(e));
 const coverId=all(opf,'meta').find(m=>m.getAttribute('name')==='cover')?.getAttribute('content');
 const image=async(path:string)=>{
  const ext=path.split('.').pop()?.toLowerCase();
  if(!ext||!['jpg','jpeg','png','gif','webp','avif'].includes(ext))return;
  const entry=zip.file(path);
  if(entry)return 'data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+await entry.async('base64');
 };
 const entries=all(opf,'item');
 const coverItem=entries.find(x=>x.getAttribute('properties')?.split(/\s+/).includes('cover-image')||x.getAttribute('id')===coverId);
 const coverPath=manifest.get(coverItem?.getAttribute('id')||'')?.href
  ??Array.from(manifest.values()).find(m=>m.type.startsWith('image/')&&/cover/i.test(m.href))?.href;
 let cover=coverPath?await image(coverPath):undefined;
 const sections:Section[]=[],pages:Page[]=[];
 const nav:NavItem[]=[];
 const navFile=manifest.get(entries.find(x=>x.getAttribute('properties')?.split(/\s+/).includes('nav'))?.getAttribute('id')||'')?.href;
 if(navFile&&zip.file(navFile)){
  const body=inertBody(await read(navFile));
  const toc=Array.from(body.querySelectorAll('nav')).find(n=>n.getAttribute('epub:type')==='toc')??body.querySelector('nav');
  toc?.querySelectorAll('a[href]').forEach(a=>nav.push({label:textOf(a),href:target(navFile,a.getAttribute('href')!)}));
 }
 for(const item of spine){if(!item.type.includes('html'))continue;const source=await read(item.href);const body=inertBody(source);
  // Use leaf text elements; never include both a wrapper and its children.
  const els=Array.from(body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote')).filter(el=>!el.querySelector('h1,h2,h3,h4,h5,h6,p,li,blockquote')&&!el.closest('nav,aside,footer,[role=\"doc-footnote\"],.fnote,.footnote,.zhusi'));
  const blocks:Block[]=els.map((el,index)=>({index,tag:el.tagName.toLowerCase(),className:el.getAttribute('class')||'',text:(()=>{const copy=el.cloneNode(true) as Element;copy.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));return (copy.textContent||'').replace(/[^\S\n]+/g,' ').replace(/ *\n */g,'\n').trim();})(),html:el.innerHTML}));
  sections.push({href:item.href,blocks});
  const imagePath=(el:Element)=>resolve(item.href,el.getAttribute('src')||el.getAttribute('href')||el.getAttribute('xlink:href')||'');
  if(!cover&&(sections.length===1||/cover/i.test(item.href))){
   const first=body.querySelector('img,image');
   if(first)cover=await image(imagePath(first));
  }
  if(full){
   // Reflow text and local images only. Never mount publisher markup or remote resources.
   const indices=new Map(els.map((el,i)=>[el,i]));
   const lines:Line[]=[];
   let anchor:string|undefined;
   for(const el of body.querySelectorAll('*')){
    if(el.closest('script,style,title,noscript,template,head'))continue;
    if(el.id)anchor=el.id;
    const tag=el.localName;
    if(tag==='img'||tag==='image'){
     const src=await image(imagePath(el));
     if(src){lines.push({tag,index:-1,text:'',image:src,anchor});anchor=undefined;}
     continue;
    }
    const index=indices.get(el)??-1;
    if(index<0&&!el.matches('p,li,blockquote,h1,h2,h3,h4,h5,h6,div,section,article,pre,figcaption,td,th,dt,dd,address'))continue;
    if(index<0&&el.querySelector('div,p,li,blockquote,section,article,h1,h2,h3,h4,h5,h6,pre,td,th,dt,dd'))continue;
    const text=blocks[index]?.text??textOf(el);
    if(!text)continue;
    const link=el.querySelector('a[href]')?.getAttribute('href');
    lines.push({text,index,tag,anchor:anchor||el.querySelector('[id]')?.id,link:link&&!link.includes(':')?target(item.href,link):undefined});
    anchor=undefined;
   }
   if(lines.length)pages.push({title:'',href:item.href,lines});
  }
 }
 const ncx=Array.from(manifest.values()).find(m=>m.type.includes('ncx'));
 if(ncx&&!nav.length){try{const doc=parseXML(await read(ncx.href),t);for(const n of all(doc,'navPoint')){const label=textOf(all(n.ownerDocument,'navLabel').find(l=>l.parentElement===n)?.getElementsByTagName('text')[0]);const source=Array.from(n.children).find(e=>e.localName==='content')?.getAttribute('src');if(source)nav.push({label,href:target(ncx.href,source)});}}catch{/* Incomplete NCX: spine is authoritative. */}}
 const parts:Page[]=[];
 for(const page of pages){
  const labels=new Map(nav.filter(n=>n.href.split('#')[0]===page.href).map(n=>[n.href.split('#')[1]||'',n.label]));
  let start=0;
  const flush=(end:number)=>{
   const lines=page.lines.slice(start,end);
   const label=labels.get(lines[0].anchor||'')||lines.find(l=>/^h[1-6]$/.test(l.tag))?.text||labels.get('')||lines.find(l=>l.text)?.text.slice(0,22)||'插图';
   parts.push({title:label,href:page.href,lines});
   start=end;
  };
  page.lines.forEach((line,i)=>{
   if(i>start&&((line.anchor&&labels.has(line.anchor))||(/^h[12]$/.test(line.tag)&&!/^h[12]$/.test(page.lines[i-1].tag))))flush(i);
  });
  flush(page.lines.length);
 }
 return {title,author,sections,nav,cover,pages:parts};
}
export function htmlToSafeText(html:string):string {const doc=new DOMParser().parseFromString(html,'text/html');return doc.body.textContent||'';}
export function blockContent(blocks:Block[]):string {return blocks.filter(b=>b.text).map(b=>`<p>${escapeHtml(b.text)}</p>`).join('');}
function escapeHtml(text:string):string{return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
export function stableId(bookId:string,href:string,start:number):string{return `${bookId}::${href}::${start}`;}
