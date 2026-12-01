import { ANALYZE_RESULT_LIMITS } from '../constants/analyze';
import { comparableText } from './llm-output';
import {
  AnalyzeResult,
  BreakdownResult,
  FeedbackResult,
  SentenceFeedback,
} from './types/analyze.result';

interface Span {
  start: number;
  end: number;
}

function spansOf(sentences: { sentence: string }[]): Span[] {
  let pos = 0;
  return sentences.map((s) => {
    const len = comparableText(s.sentence).length;
    const span = { start: pos, end: pos + len };
    pos += len;
    return span;
  });
}

function joined(sentences: { sentence: string }[]): string {
  return sentences.map((s) => comparableText(s.sentence)).join('');
}

function matchByPosition(
  breakdown: BreakdownResult,
  feedback: FeedbackResult,
): SentenceFeedback[][] | null {
  if (joined(breakdown.sentences) !== joined(feedback.sentences)) return null;
  const targets = spansOf(breakdown.sentences);
  const sources = spansOf(feedback.sentences);
  const groups: SentenceFeedback[][] = targets.map(() => []);
  feedback.sentences.forEach((f, i) => {
    const src = sources[i];
    const at = targets.findIndex((t) => src.start < t.end && t.start < src.end);
    if (at >= 0) groups[at].push(f);
  });
  return groups;
}

function matchByText(
  breakdown: BreakdownResult,
  feedback: FeedbackResult,
): SentenceFeedback[][] {
  const byText = new Map<string, SentenceFeedback>();
  for (const f of feedback.sentences) {
    const key = comparableText(f.sentence);
    if (!byText.has(key)) byText.set(key, f);
  }
  return breakdown.sentences.map((s) => {
    const f = byText.get(comparableText(s.sentence));
    return f ? [f] : [];
  });
}

export function attachFeedback(
  breakdown: BreakdownResult,
  feedback: FeedbackResult | null,
): AnalyzeResult {
  const groups = feedback
    ? (matchByPosition(breakdown, feedback) ?? matchByText(breakdown, feedback))
    : breakdown.sentences.map(() => []);

  return {
    sentences: breakdown.sentences.map((s, i) => {
      const correction = groups[i].find((f) => f.correction)?.correction;
      const notes = groups[i]
        .flatMap((f) => f.notes)
        .slice(0, ANALYZE_RESULT_LIMITS.notesPerSentence);
      return { ...s, ...(correction && { correction }), notes };
    }),
  };
}
