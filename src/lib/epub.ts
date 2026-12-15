import JSZip from 'jszip';
import type {Block,NavItem,ParsedBook,Section} from './types';
function parseXML(text:string):Document {const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw new Error('EPUB XML 不合法');return doc;}
function all(doc:Document,tag:string):Element[]{return Array.from(doc.getElementsByTagName('*')).filter(e=>e.localName===tag);}
function resolve(base:string,rel:string):string {const parts=base.split('/').slice(0,-1);for(const component of decodeURIComponent(rel.split('#')[0]).split('/')){if(!component||component==='.')continue;if(component==='..')parts.pop();else parts.push(component);}return parts.join('/');}
function textOf(x:Element|undefined):string{return (x?.textContent||'').trim();}
export async function parseEpub(file:File):Promise<ParsedBook>{
 const zip=await JSZip.loadAsync(file);
 const read=async(path:string)=>{const entry=zip.file(path);if(!entry)throw new Error('EPUB 缺少 '+path);return await entry.async('text');};
 const container=parseXML(await read('META-INF/container.xml'));
 const opfPath=all(container,'rootfile')[0]?.getAttribute('full-path');if(!opfPath)throw new Error('找不到 OPF');
 const opf=parseXML(await read(opfPath));const meta=all(opf,'metadata')[0];
 const title=textOf(meta&&all(meta.ownerDocument,'title')[0])||file.name.replace(/\.epub$/i,'');
 const author=textOf(meta&&all(meta.ownerDocument,'creator')[0])||'未知作者';
 const manifest=new Map<string,{href:string,type:string}>();
 all(opf,'item').forEach(e=>{const id=e.getAttribute('id'),href=e.getAttribute('href');if(id&&href)manifest.set(id,{href:resolve(opfPath,href),type:e.getAttribute('media-type')||''});});
 const spine=all(opf,'itemref').map(e=>manifest.get(e.getAttribute('idref')||'')).filter((e):e is {href:string;type:string}=>Boolean(e));
 const sections:Section[]=[];
 for(const item of spine){if(!item.type.includes('xhtml'))continue;const source=await read(item.href);const doc=new DOMParser().parseFromString(source,'text/html');const body=doc.body; if(!body)continue;
  // Use leaf text elements; never include both a wrapper and its children.
  const els=Array.from(body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote')).filter(el=>!el.querySelector('h1,h2,h3,h4,h5,h6,p,li,blockquote')&&!el.closest('nav,aside,footer,[role=\"doc-footnote\"],.fnote,.footnote,.zhusi'));
  const blocks:Block[]=els.map((el,index)=>({index,tag:el.tagName.toLowerCase(),className:el.getAttribute('class')||'',text:(()=>{const copy=el.cloneNode(true) as Element;copy.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));return (copy.textContent||'').replace(/[^\S\n]+/g,' ').replace(/ *\n */g,'\n').trim();})(),html:el.innerHTML}));
  sections.push({href:item.href,blocks});
 }
 const ncx=Array.from(manifest.values()).find(m=>m.type.includes('ncx'));const nav:NavItem[]=[];
 if(ncx){try{const doc=parseXML(await read(ncx.href));for(const n of all(doc,'navPoint')){const label=textOf(all(n.ownerDocument,'navLabel').find(l=>l.parentElement===n)?.getElementsByTagName('text')[0]);const source=Array.from(n.children).find(e=>e.localName==='content')?.getAttribute('src');if(source)nav.push({label,href:resolve(ncx.href,source)});}}catch{/* Incomplete NCX: spine is authoritative. */}}
 return {title,author,sections,nav};
}
export function htmlToSafeText(html:string):string {const doc=new DOMParser().parseFromString(html,'text/html');return doc.body.textContent||'';}
export function blockContent(blocks:Block[]):string {return blocks.filter(b=>b.text).map(b=>`<p>${escapeHtml(b.text)}</p>`).join('');}
function escapeHtml(text:string):string{return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
export function stableId(bookId:string,href:string,start:number):string{return `${bookId}::${href}::${start}`;}
