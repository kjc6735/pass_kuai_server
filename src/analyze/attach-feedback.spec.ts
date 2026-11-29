import { attachFeedback } from './attach-feedback';
import { BreakdownResult, SentenceFeedback } from './types/analyze.result';

function breakdown(...sentences: string[]): BreakdownResult {
  return {
    sentences: sentences.map((sentence) => ({
      sentence,
      translation: `${sentence} 번역`,
      words: [{ text: sentence, pinyin: 'p', meaning: 'm', syllables: [] }],
    })),
  };
}

const fix = (sentence: string, corrected: string): SentenceFeedback => ({
  sentence,
  correction: { sentence: corrected, reason: '이유' },
  notes: [`${sentence} 설명`],
});

describe('attachFeedback', () => {
  it('같은 문장끼리 교정과 설명을 붙인다', () => {
    const result = attachFeedback(breakdown('他比我很高。', '你呢？'), {
      sentences: [
        { sentence: '你呢？', notes: ['呢 설명'] },
        fix('他比我很高。', '他比我高。'),
      ],
    });

    expect(result.sentences[0]).toMatchObject({
      sentence: '他比我很高。',
      translation: '他比我很高。 번역',
      correction: { sentence: '他比我高。', reason: '이유' },
      notes: ['他比我很高。 설명'],
    });
    expect(result.sentences[1].notes).toEqual(['呢 설명']);
    expect(result.sentences[1]).not.toHaveProperty('correction');
  });

  it('문장부호와 공백 차이는 무시하고 맞춘다', () => {
    const result = attachFeedback(breakdown('我没去了'), {
      sentences: [fix(' 我没去了。', '我没去。')],
    });

    expect(result.sentences[0].correction?.sentence).toBe('我没去。');
  });

  it('교정 쪽이 두 문장을 하나로 묶었으면 앞 문장에 붙인다', () => {
    const result = attachFeedback(breakdown('他比我很高。', '你呢？'), {
      sentences: [fix('他比我很高，你呢？', '他比我高，你呢？')],
    });

    expect(result.sentences[0].correction?.sentence).toBe('他比我高，你呢？');
    expect(result.sentences[0].notes).toEqual(['他比我很高，你呢？ 설명']);
    expect(result.sentences[1]).not.toHaveProperty('correction');
    expect(result.sentences[1].notes).toEqual([]);
  });

  it('교정 쪽이 한 문장을 둘로 나눴으면 설명을 모으고 첫 교정을 쓴다', () => {
    const result = attachFeedback(breakdown('他比我很高，你呢？'), {
      sentences: [
        fix('他比我很高，', '他比我高，'),
        { sentence: '你呢？', notes: ['呢 설명'] },
      ],
    });

    expect(result.sentences[0].correction?.sentence).toBe('他比我高，');
    expect(result.sentences[0].notes).toEqual(['他比我很高， 설명', '呢 설명']);
  });

  it('설명은 문장당 상한까지만 모은다', () => {
    const result = attachFeedback(breakdown('一二三'), {
      sentences: [...'一二三'].map((ch) => ({
        sentence: ch,
        notes: [`${ch}1`, `${ch}2`],
      })),
    });

    expect(result.sentences[0].notes).toEqual([
      '一1',
      '一2',
      '二1',
      '二2',
      '三1',
    ]);
  });

  it('원문 글자가 서로 다르면 같은 문장끼리만 붙인다', () => {
    const result = attachFeedback(breakdown('我没去了', '你呢'), {
      sentences: [
        fix('我没有去了', '我没去'),
        { sentence: '你呢', notes: ['呢'] },
      ],
    });

    expect(result.sentences[0]).not.toHaveProperty('correction');
    expect(result.sentences[0].notes).toEqual([]);
    expect(result.sentences[1].notes).toEqual(['呢']);
  });

  it('교정 결과가 없으면 모든 문장의 설명을 비운다', () => {
    const result = attachFeedback(breakdown('你好'), null);

    expect(result.sentences[0].notes).toEqual([]);
    expect(result.sentences[0]).not.toHaveProperty('correction');
  });
});
