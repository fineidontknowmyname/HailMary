import { execFile } from 'node:child_process';
import path from 'node:path';
import type { Fixture, QueryResult } from '@hailmary/types/src/learning';
import { remoteEvaluate, type EvaluationIdentity } from './remoteEvaluator';

let workers = 0;
// This runner is deliberately unavailable to deployed applications. An OS-isolated
// evaluator must replace it before opening automatic execution to public learners.
export function checkerAvailable() {
  return process.env.NODE_ENV === 'development' && process.env.LEARNING_LOCAL_CHECKER === 'true';
}
export async function evaluate(query: string, reference: string, fixtures: Fixture[], localRequest: boolean, identity?:EvaluationIdentity): Promise<QueryResult> {
  if(identity&&process.env.LEARNING_REMOTE_CHECKER_ENABLED==='true')return remoteEvaluate(query,reference,fixtures,identity);
  if (!checkerAvailable() || !localRequest) return { ok: false, error: 'Automatic query checking is unavailable. Your attempt is saved; use the rubric for self-review.' };
  if (workers >= 2) return { ok: false, error: 'Checker busy. Your work is saved; retry shortly.' };
  workers++;
  return new Promise(resolve => {
    const env = Object.fromEntries(['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP'].filter(k => process.env[k]).map(k => [k, process.env[k]]));
    const child = execFile('python', ['-I', path.join(__dirname, 'evaluator.py')], { timeout: 2000, maxBuffer: 128000, windowsHide: true, env, cwd: __dirname }, (error, output) => {
      workers--;
      if (error) return resolve({ ok: false, error: 'Query checker unavailable or timed out. No correctness awarded.' });
      try { resolve(JSON.parse(output)); } catch { resolve({ ok: false, error: 'Query checker returned no result.' }); }
    });
    child.stdin?.on('error', () => {});
    child.stdin?.end(JSON.stringify({ query, reference, fixtures }));
  });
}
