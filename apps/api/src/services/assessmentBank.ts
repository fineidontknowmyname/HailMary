import { createHash, randomInt } from 'node:crypto';
import { mockQuestions, type RawQuestion } from '../data/mockQuestions';
import { codevitaQuestions } from '../data/codevitaQuestions';

function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const target = randomInt(index + 1);
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}
export function prepareAssessment(variant: 'mock' | 'codevita') {
  const bank = variant === 'mock' ? mockQuestions : codevitaQuestions;
  if (!bank.length || new Set(bank.map(question => String(question.id))).size !== bank.length) throw new Error('Invalid assessment bank identity.');
  const version = createHash('sha256').update(JSON.stringify(bank)).digest('hex');
  const keys: Record<string, { correctAnswerIndex: number; explanation: string }> = {};
  const questions = shuffle(bank).map((question: RawQuestion) => {
    if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length) throw new Error('Invalid assessment key.');
    const order = shuffle(question.options.map((_, index) => index));
    const id = `${variant}:${question.id}`;
    keys[id] = { correctAnswerIndex: order.indexOf(question.answer), explanation: question.explanation };
    return {
      id, section: (question.section || question.cat || 'general').trim().toLowerCase(), question_text: question.text,
      options: order.map(index => question.options[index]), difficulty: question.diff,
      company_tags: [], ...(question.dataCtx ? { dataCtx: question.dataCtx } : {}),
    };
  });
  return { questions, secret: keys, version, duration: variant === 'mock' ? 1800 : 2700 };
}
