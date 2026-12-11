import Groq from 'groq-sdk';
import type { ChatCompletionCreateParamsNonStreaming } from 'groq-sdk/resources/chat/completions';
import { reserveAiBudget } from './aiBudget';

export const MODEL = 'openai/gpt-oss-20b';
const policies = {
  doubt: { tier: 'hybrid', promptVersion: 'doubt-v1', completionLimit: 600, temperature: 0.4 },
  reflection: { tier: 'hybrid', promptVersion: 'reflection-evaluation-v1', completionLimit: 300, temperature: 0.1 },
  'session-tutor': { tier: 'hybrid', promptVersion: 'session-tutor-v1', completionLimit: 700, temperature: 0.6 },
  'studio-coach': { tier: 'hybrid', promptVersion: 'studio-coach-v1', completionLimit: 450, temperature: 0.2 },
} as const;

type ProviderTask = keyof typeof policies;
type ProviderRequest = ChatCompletionCreateParamsNonStreaming;
type Usage = { prompt_tokens: number; completion_tokens: number; total_tokens: number };
type Provider = (request: ProviderRequest, signal: AbortSignal) => Promise<{ content?: string | null; usage?: Usage }>;
type Reserve = (ownerId: string, tokens: number) => Promise<boolean>;
type Telemetry = (event: Record<string, unknown>) => void;

async function reserveWithinDeadline(reserve: Reserve, ownerId: string, tokens: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('AI_BUDGET_TIMEOUT')), 2000);
    });
    return await Promise.race([deadline, reserve(ownerId, tokens)]);
  } finally {
    clearTimeout(timer);
  }
}

let groq: Groq | undefined;
const sendToGroq: Provider = async (request, signal) => {
  groq ??= new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 0 });
  const response = await groq.chat.completions.create(request, { signal });
  return { content: response.choices[0]?.message?.content, usage: response.usage };
};

export function emitAiTelemetry(event: Record<string, unknown>) {
  console.info(JSON.stringify({ event: 'hailmary-ai', ...event }));
}

export function createHybridIntelligence({ send, reserve, emit }: { send: Provider; reserve: Reserve; emit: Telemetry }) {
  return async function run<T>(task: ProviderTask, ownerId: string, messages: ProviderRequest['messages'], parse: (text: string) => T | null): Promise<T | null> {
    const policy = policies[task];
    const startedAt = Date.now();
    const controller = new AbortController();
    const estimatedInputTokens = Buffer.byteLength(JSON.stringify(messages), 'utf8') + 256;
    const reservedTokens = estimatedInputTokens + policy.completionLimit;
    let outcome = 'budget-unavailable';
    let providerCalled = false;
    let usage: Usage | undefined;

    try {
      if (estimatedInputTokens > 12_000) { outcome = 'input-limit'; return null; }
      if (!await reserveWithinDeadline(reserve, ownerId, reservedTokens)) { outcome = 'budget-denied'; return null; }

      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        providerCalled = true;
        outcome = 'provider-error';
        const response = await send({
          model: MODEL, messages, temperature: policy.temperature, reasoning_effort: 'low',
          max_completion_tokens: policy.completionLimit,
          ...((task === 'reflection' || task === 'studio-coach') ? { response_format: { type: 'json_object' } } : {}),
        }, controller.signal);
        usage = response.usage;
        if (controller.signal.aborted) { outcome = 'timeout'; return null; }
        outcome = 'invalid-output';
        const result = response.content ? parse(response.content) : null;
        if (result !== null) outcome = 'success';
        return result;
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      if (controller.signal.aborted) outcome = 'timeout';
      return null;
    } finally {
      emit({ task, tier: policy.tier, promptVersion: policy.promptVersion, model: MODEL, outcome, providerCalled,
        reservedTokens, inputTokens: usage?.prompt_tokens ?? null, outputTokens: usage?.completion_tokens ?? null,
        totalTokens: usage?.total_tokens ?? null, durationMs: Date.now() - startedAt });
    }
  };
}

export const runHybridAi = createHybridIntelligence({
  send: sendToGroq,
  reserve: (ownerId, tokens) => process.env.GROQ_API_KEY ? reserveAiBudget(ownerId, tokens) : Promise.resolve(false),
  emit: emitAiTelemetry,
});
