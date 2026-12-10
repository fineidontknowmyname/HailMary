import { redis } from '../lib/redis';

const dayMs = 86400000;
const expirySeconds = 2 * 86400;
const charge = `
local amount = tonumber(ARGV[1])
for i = 1, #KEYS do
  local used = tonumber(redis.call('GET', KEYS[i]) or '0')
  if used + amount > tonumber(ARGV[i + 1]) then return 0 end
end
for i = 1, #KEYS do
  redis.call('INCRBY', KEYS[i], amount)
  redis.call('EXPIRE', KEYS[i], ARGV[4])
end
return 1
`;

function readLimit(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  const limit = Number(value);
  if (value.trim() === '' || !Number.isSafeInteger(limit) || limit < 0) throw new Error('AI_BUDGET_MISCONFIGURED');
  return limit;
}

let localDay = -1;
let localTotal = 0;
const localUsers = new Map<string, number>();

export async function reserveAiBudget(ownerId: string, tokens: number, now = Date.now()) {
  if (!ownerId || !Number.isSafeInteger(tokens) || tokens < 1) return false;
  const userLimit = readLimit(process.env.AI_USER_DAILY_TOKENS, 100_000);
  const platformLimit = readLimit(process.env.AI_PLATFORM_DAILY_TOKENS, 2_000_000);
  const day = Math.floor(now / dayMs);
  if (redis) {
    const namespace = process.env.AI_BUDGET_NAMESPACE?.trim() || process.env.NODE_ENV || 'development';
    const scope = `ai-budget:{${namespace}:${day}}`;
    const outcome = await redis.eval<number[], number>(charge, [`${scope}:user:${ownerId}`, `${scope}:total`], [tokens, userLimit, platformLimit, expirySeconds]);
    return outcome === 1;
  }
  if (process.env.NODE_ENV === 'production') return false;

  if (localDay !== day) {
    localDay = day;
    localTotal = 0;
    localUsers.clear();
  }
  const used = localUsers.get(ownerId) ?? 0;
  if (used + tokens > userLimit || localTotal + tokens > platformLimit) return false;
  if (!localUsers.has(ownerId) && localUsers.size >= 10_000) return false;
  localUsers.set(ownerId, used + tokens);
  localTotal += tokens;
  return true;
}
