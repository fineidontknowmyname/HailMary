import { createElement, type ReactNode, useMemo } from 'react';
const tags=new Set(['table','thead','tbody','tfoot','tr','th','td','div','span','strong','em','p','br','ul','ol','li','caption']);
const dropped=new Set(['script','style','iframe','object','embed','svg','math','link','meta','template']);
function render(node:Node,key:string):ReactNode{
  if(node.nodeType===Node.TEXT_NODE)return node.textContent;
  if(node.nodeType!==Node.ELEMENT_NODE)return null;
  const tag=(node as Element).localName.toLowerCase();if(dropped.has(tag))return null;
  const children=Array.from(node.childNodes,(child,index)=>render(child,key+'.'+index));
  if(!tags.has(tag))return children;
  const props={key,...(tag==='table'?{className:'data-table'}:tag==='div'?{className:'data-context'}:{})};
  return createElement(tag,props,...children);
}
export function AssessmentDataContext({html}:{html:string}){
  const content=useMemo(()=>{const template=document.createElement('template');template.innerHTML=html.slice(0,24_000);return Array.from(template.content.childNodes,(node,index)=>render(node,String(index)));},[html]);
  return <div className="assessment-data-ctx" style={{marginBottom:'1.5rem',background:'var(--surface2)',padding:'1rem',borderLeft:'3px solid var(--red)',fontSize:'0.85rem'}}>{content}</div>;
}
