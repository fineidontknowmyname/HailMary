import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

// Match Vite's production environment resolution, including local .env files.
// Never print values, which may be supplied through Cloudflare build secrets.
const env = loadEnv('production', fileURLToPath(new URL('../', import.meta.url)), 'VITE_');
const required = ['VITE_API_BASE_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
const missing = required.filter(name => !env[name]?.trim());
if (missing.length) {
  console.error('Cloudflare frontend build is missing: ' + missing.join(', '));
  console.error('Configure these under Workers & Pages > Settings > Builds > Variables and secrets for the selected Production or Previews Base environment.');
  process.exitCode = 1;
} else {
  console.log('Cloudflare frontend build environment: required variables present.');
}
