import { ANALYZE_RESULT_LIMITS as L } from '../constants/analyze';
import { validateFeedbackResult } from './feedback-result.validator';

function validResult(): any {
  return {
    sentences: [
      {
        sentence: '他比我很高。',
        correction: {
          sentence: '他比我高。',
          reason: '比 비교문에서는 형용사 앞에 很을 쓰지 않아요.',
          syllables: [
            { hanzi: '他', pinyin: 'tā', tone: 1 },
            { hanzi: '比', pinyin: 'bǐ', tone: 3 },
            { hanzi: '我', pinyin: 'wǒ', tone: 3 },
            { hanzi: '高', pinyin: 'gāo', tone: 1 },
          ],
        },
        notes: [
          "차이를 강조하려면 '他比我高多了'(tā bǐ wǒ gāo duō le)라고 해요.",
        ],
      },
    ],
  };
}

function expectFail(raw: unknown, kind: 'tooLong' | 'malformed', path: string) {
  const r = validateFeedbackResult(raw);
  expect(r.ok).toBe(false);
  if (r.ok) return;
  expect(r.kind).toBe(kind);
  expect(r.issues.map((i) => i.path)).toContain(path);
}

describe('validateFeedbackResult', () => {
  it('올바른 결과는 그대로 통과한다', () => {
    expect(validateFeedbackResult(validResult())).toEqual({
      ok: true,
      value: validResult(),
    });
  });

  it('문장이 하나도 없어도 통과한다', () => {
    expect(validateFeedbackResult({ sentences: [] }).ok).toBe(true);
  });

  it('앞뒤 공백을 정리한다', () => {
    const raw = validResult();
    raw.sentences[0].sentence = ' 他比我很高。 ';
    raw.sentences[0].correction.sentence = ' 他比我高。\n';
    raw.sentences[0].correction.reason = ' 이유 ';

    const r = validateFeedbackResult(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sentences[0]).toMatchObject({
      sentence: '他比我很高。',
      correction: { sentence: '他比我高。', reason: '이유' },
    });
  });

  it('교정이 없거나 null이면 correction 키를 두지 않는다', () => {
    const raw = validResult();
    raw.sentences.push({ ...raw.sentences[0], correction: null });
    delete raw.sentences[0].correction;

    const r = validateFeedbackResult(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sentences[0]).not.toHaveProperty('correction');
    expect(r.value.sentences[1]).not.toHaveProperty('correction');
  });

  it('문장부호와 공백만 다른 교정은 뺀다', () => {
    const raw = validResult();
    raw.sentences[0].correction.sentence = '他比我 很高！';

    const r = validateFeedbackResult(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sentences[0]).not.toHaveProperty('correction');
  });

  it.each([[undefined], [null]])(
    '교정 음절이 %p이면 음절 없이 통과한다',
    (syllables) => {
      const raw = validResult();
      if (syllables === undefined) delete raw.sentences[0].correction.syllables;
      else raw.sentences[0].correction.syllables = syllables;

      const r = validateFeedbackResult(raw);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.sentences[0].correction).toBeDefined();
      expect(r.value.sentences[0].correction).not.toHaveProperty('syllables');
    },
  );

  it('교정 음절의 글자가 고친 문장과 다르면 음절만 뺀다', () => {
    const raw = validResult();
    raw.sentences[0].correction.syllables.pop();

    const r = validateFeedbackResult(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sentences[0].correction?.sentence).toBe('他比我高。');
    expect(r.value.sentences[0].correction).not.toHaveProperty('syllables');
  });

  it('교정 음절의 성조가 잘못되면 실패한다', () => {
    const raw = validResult();
    raw.sentences[0].correction.syllables[0].tone = 5;
    expectFail(raw, 'malformed', 'sentences[0].correction.syllables[0].tone');
  });

  it.each(['sentence', 'reason'])(
    '교정의 %s가 비어 있으면 실패한다',
    (field) => {
      const raw = validResult();
      raw.sentences[0].correction[field] = ' ';
      expectFail(raw, 'malformed', `sentences[0].correction.${field}`);
    },
  );

  it('교정이 객체가 아니면 실패한다', () => {
    const raw = validResult();
    raw.sentences[0].correction = '他比我高。';
    expectFail(raw, 'malformed', 'sentences[0].correction');
  });

  it('교정 이유가 상한을 넘으면 tooLong으로 실패한다', () => {
    const raw = validResult();
    raw.sentences[0].correction.reason = '가'.repeat(L.correctionReason + 1);
    expectFail(raw, 'tooLong', 'sentences[0].correction.reason');
  });

  it.each([[undefined], [null]])('설명이 %p이면 빈 배열로 본다', (notes) => {
    const raw = validResult();
    if (notes === undefined) delete raw.sentences[0].notes;
    else raw.sentences[0].notes = notes;

    const r = validateFeedbackResult(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sentences[0].notes).toEqual([]);
  });

  it('설명은 앞뒤 공백을 정리하고 빈 항목은 뺀다', () => {
    const raw = validResult();
    raw.sentences[0].notes = ['  첫 설명 ', ' ', '', '둘째 설명'];

    const r = validateFeedbackResult(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.sentences[0].notes).toEqual(['첫 설명', '둘째 설명']);
  });

  it('설명이 너무 많으면 tooLong으로 실패한다', () => {
    const raw = validResult();
    raw.sentences[0].notes = Array.from(
      { length: L.notesPerSentence + 1 },
      (_, i) => `설명 ${i}`,
    );
    expectFail(raw, 'tooLong', 'sentences[0].notes');
  });

  it('설명 하나가 상한을 넘으면 tooLong으로 실패한다', () => {
    const raw = validResult();
    raw.sentences[0].notes = ['가'.repeat(L.note + 1)];
    expectFail(raw, 'tooLong', 'sentences[0].notes');
  });

  it.each([[['설명', 3]], ['설명']])(
    '설명이 문자열 배열이 아니면(%p) 실패한다',
    (notes) => {
      const raw = validResult();
      raw.sentences[0].notes = notes;
      expectFail(raw, 'malformed', 'sentences[0].notes');
    },
  );

  it.each([[null], [undefined], ['문자열'], [[]]])(
    '최상위가 객체가 아니면(%p) 실패한다',
    (raw) => {
      expectFail(raw, 'malformed', '(root)');
    },
  );

  it('sentences가 없으면 실패한다', () => {
    expectFail({}, 'malformed', 'sentences');
  });
});
