import { writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { securityHeaders } from './security-headers.mjs';

const dist=new URL('../dist/',import.meta.url);
for(const path of ['index.html','learn/index.html','portfolio-entry.html','404.html'])await access(new URL(path,dist));
const headers=['/*',...Object.entries(securityHeaders).map(([name,value])=>`  ${name}: ${value}`),'','/assets/*','  Cache-Control: public, max-age=31536000, immutable',''].join('\n');
await writeFile(new URL('_headers',dist),headers,'utf8');
console.log(`Prepared Cloudflare headers in ${fileURLToPath(dist)}`);
