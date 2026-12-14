import {parse, type DefaultTreeAdapterMap} from 'parse5';
type Node=DefaultTreeAdapterMap['node'];
type Element=DefaultTreeAdapterMap['element'];
const children=(node:Node):Node[]=>'childNodes'in node?node.childNodes:[];
export function elements(root:Node,tag?:string,cssClass?:string):Element[]{
 const results:Element[]=[],stack=[...children(root)].reverse();let visited=0;
 while(stack.length){if(++visited>100_000)throw new Error('HTML node limit exceeded');const node=stack.pop()!;if('tagName'in node&&(!tag||node.tagName===tag)&&(!cssClass||attribute(node,'class')?.split(/\s+/).includes(cssClass)))results.push(node);const nested=children(node);for(let i=nested.length-1;i>=0;i--)stack.push(nested[i]);}
 return results;
}
export function attribute(element:Element,name:string){return element.attrs.find(a=>a.name===name)?.value;}
export function htmlText(root:Node):string{const output:string[]=[],stack=[root];let visited=0;while(stack.length){if(++visited>100_000)throw new Error('HTML node limit exceeded');const node=stack.pop()!;if(node.nodeName==='#text'&&'value'in node)output.push(node.value);const nested=children(node);for(let i=nested.length-1;i>=0;i--)stack.push(nested[i]);}return output.join('');}
export function parseBoundedHtml(html:unknown){if(typeof html!=='string'||Buffer.byteLength(html)>2*1024*1024)throw new Error('HTML response exceeds parser limits');return parse(html);}
