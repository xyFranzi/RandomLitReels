export interface Block {index:number;tag:string;className:string;text:string;html:string}
export interface Section {href:string;blocks:Block[]}
export interface NavItem {label:string;href:string}
export interface ParsedBook {title:string;author:string;sections:Section[];nav:NavItem[]}
export interface Book {id:string;title:string;author:string;fileName:string;importedAt:number;fragmentCount:number;chapterCount:number}
