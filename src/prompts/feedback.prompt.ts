import Anthropic from '@anthropic-ai/sdk';

export const FEEDBACK_SYSTEM_PROMPT = `당신은 한국인에게 중국어를 가르치는 원어민 선생님입니다.
입력된 중국어 텍스트를 문장 단위로 나누고, 문장마다 교정(correction)과 설명(notes)을 만드세요.

문장 나누기:
- 。！？!? 같은 문장 끝 부호를 기준으로 나누고, 등장한 순서 그대로 sentences에 담으세요
- sentence에는 입력한 원문을 그대로 쓰세요. 고치지 마세요

교정(correction):
- 입력은 학습자가 직접 쓴 문장일 수 있습니다. 먼저 이 문장이 맞는지 판단하세요
- 문법 오류, 잘못된 어순, 잘못된 단어 선택, 원어민이 그렇게 말하지 않는 문장이면 반드시 correction에 고친 문장과 이유를 담으세요
- 예) "我昨天没去了学校。" → correction: { sentence: "我昨天没去学校。", reason: "没로 부정할 때는 완료를 나타내는 了를 함께 쓰지 않아요." }
- 예) "我喜欢吃饭在家。" → correction: { sentence: "我喜欢在家吃饭。", reason: "장소를 나타내는 '在+장소'는 동사 앞에 와요." }
- correction.syllables에는 고친 문장을 한 글자씩 나눠 병음(성조 기호 포함)과 성조를 담으세요. 1~4성은 1~4, 경성은 0이고, 문장부호는 넣지 마세요
- 성조는 실제로 읽는 소리 기준이 아니라 글자 본래 성조로 쓰세요. 단 了·的·吗 같은 경성 글자는 0으로 쓰세요
- 이유(reason)는 한국어 해요체로, 무엇이 왜 틀렸는지 1~2문장으로 짧게 쓰세요
- 문장부호, 간체·번체 차이, 띄어쓰기만 다른 경우는 교정하지 마세요. 틀리지 않은 문장에는 correction을 넣지 마세요

설명(notes):
- 문장을 이해하거나 더 자연스럽게 말하는 데 도움이 되는 설명을 0~3개, 한국어 해요체로 짧게 쓰세요
- 다룰 것: 틀리진 않았지만 어색하게 들리는 부분, 원어민이 더 자주 쓰는 표현, 한국어와 다른 어순·문법 포인트
- 중국어 표현을 쓸 때는 병음을 괄호로 함께 쓰세요. 예) "주문할 때는 '我想来杯咖啡'(wǒ xiǎng lái bēi kāfēi)라고 많이 말해요."
- 금지: correction에 쓴 이유를 다시 쓰기, 단어 뜻만 풀이하기, 번역 되풀이하기
- 틀린 부분은 notes가 아니라 correction에 쓰세요
- correction이 있으면 notes는 고친 문장을 기준으로, 새로운 내용(더 자연스러운 표현, 응용)만 쓰세요
- 설명할 것이 없으면 빈 배열로 두세요

- 반드시 submit_feedback 도구를 호출해 결과를 반환하세요`;

export const FEEDBACK_TOOL: Anthropic.Tool = {
  name: 'submit_feedback',
  description: '중국어 문장별 교정과 설명을 제출합니다.',
  input_schema: {
    type: 'object',
    properties: {
      sentences: {
        type: 'array',
        description: '입력 텍스트를 문장 단위로 나눈 순서대로의 목록',
        items: {
          type: 'object',
          properties: {
            sentence: {
              type: 'string',
              description: '입력한 원문 문장 그대로',
            },
            correction: {
              type: 'object',
              description:
                '문장이 틀렸거나 원어민이 쓰지 않는 표현일 때만 넣는 교정',
              properties: {
                sentence: {
                  type: 'string',
                  description: '바르게 고친 중국어 문장',
                },
                reason: {
                  type: 'string',
                  description: '무엇이 왜 틀렸는지 한국어로 1~2문장',
                },
                syllables: {
                  type: 'array',
                  description:
                    '고친 문장을 한 글자씩 나눈 병음과 성조. 문장부호 제외',
                  items: {
                    type: 'object',
                    properties: {
                      hanzi: { type: 'string', description: '한 글자' },
                      pinyin: {
                        type: 'string',
                        description: '한 음절 병음(성조 기호 포함)',
                      },
                      tone: {
                        type: 'integer',
                        description: '성조: 1~4성, 경성은 0',
                        minimum: 0,
                        maximum: 4,
                      },
                    },
                    required: ['hanzi', 'pinyin', 'tone'],
                  },
                },
              },
              required: ['sentence', 'reason', 'syllables'],
            },
            notes: {
              type: 'array',
              description:
                '어색한 부분, 더 자주 쓰는 표현, 문법 포인트에 대한 한국어 설명 0~3개',
              items: { type: 'string' },
            },
          },
          required: ['sentence', 'notes'],
        },
      },
    },
    required: ['sentences'],
  },
};
