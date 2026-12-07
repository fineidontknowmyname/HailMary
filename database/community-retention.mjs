// Operator-run retention job. Configure an approved connection before scheduling it.
import pg from 'pg';
import dotenv from 'dotenv';
import { mkdir,appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url)),quiet:true});
dotenv.config({path:fileURLToPath(new URL('../apps/api/.env',import.meta.url)),quiet:true});
const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000,statement_timeout:10000});
try{if(!process.env.DATABASE_URL)throw Error('An operator-approved DATABASE_URL is required.');await client.connect();const {rows}=await client.query('SELECT public.community_retention() result');const result={at:new Date().toISOString(),...rows[0].result};console.log(JSON.stringify(result));try{const folder=new URL('../docs/community-operations/',import.meta.url);await mkdir(folder,{recursive:true});await appendFile(new URL('retention.log',folder),JSON.stringify(result)+'\n');}catch{console.error('Retention was applied, but its operation log could not be written. Restore logging before the next scheduled run.');process.exitCode=1;}}catch{console.error('Community retention did not complete. Check the approved connection, grants and migration; no connection credentials are printed.');process.exitCode=1;}finally{await client.end();}
