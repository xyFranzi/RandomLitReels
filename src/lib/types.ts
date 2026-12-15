export interface Block {index:number;tag:string;className:string;text:string;html:string}
export interface Section {href:string;blocks:Block[]}
export interface NavItem {label:string;href:string}
export interface ParsedBook {title:string;author:string;sections:Section[];nav:NavItem[];cover?:string;pages?:Page[]}
export interface Book {id:string;title:string;author:string;fileName:string;importedAt:number;fragmentCount:number;chapterCount:number;cover?:string;original?:boolean}
export interface Line {text:string;index:number;tag:string;image?:string;anchor?:string;link?:string}
export interface Page {title:string;href:string;lines:Line[]}
export interface Place {page:number;line:number;fraction?:number;legacy?:boolean;origin?:{href:string;index:number;last?:number}}
export interface Progress extends Place {bookId:string;updatedAt:number;percent:number;title:string}
export interface Mark extends Place {id:string;bookId:string;text:string;title:string;start?:number;endLine?:number;end?:number;createdAt?:number}
export interface Exploration {id:string;seed:string;exclude?:string;bookId?:string;updatedAt:number}

