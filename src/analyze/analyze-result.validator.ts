import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ANALYZE_RESULT_LIMITS } from '../constants/analyze';
import {
  LlmOutputValidation,
  parseLlmOutput,
  toValidation,
  Trim,
  TrimOptional,
} from './llm-output';
import { BreakdownResult } from './types/analyze.result';

const L = ANALYZE_RESULT_LIMITS;

export class SyllableDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.syllableHanzi)
  hanzi: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.syllablePinyin)
  pinyin: string;

  @IsInt()
  @Min(0)
  @Max(4)
  tone: number;
}

class WordDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.wordText)
  text: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.wordPinyin)
  pinyin: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.meaning)
  meaning: string;

  @TrimOptional()
  @IsOptional()
  @IsString()
  @MaxLength(L.pos)
  pos?: string;

  @IsArray()
  @ArrayMaxSize(L.syllablesPerWord)
  @ValidateNested({ each: true })
  @Type(() => SyllableDto)
  syllables: SyllableDto[];
}

class SentenceAnalysisDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.sentence)
  sentence: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.translation)
  translation: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(L.wordsPerSentence)
  @ValidateNested({ each: true })
  @Type(() => WordDto)
  words: WordDto[];
}

class AnalyzeResultDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(L.sentences)
  @ValidateNested({ each: true })
  @Type(() => SentenceAnalysisDto)
  sentences: SentenceAnalysisDto[];
}

export function sentencePinyin(words: { pinyin: string }[]): string {
  return words.map((w) => w.pinyin).join(' ');
}

export function validateAnalyzeResult(
  raw: unknown,
): LlmOutputValidation<BreakdownResult> {
  const { dto, issues } = parseLlmOutput(AnalyzeResultDto, raw);

  if (dto && issues.length === 0) {
    dto.sentences.forEach((s, i) => {
      if (sentencePinyin(s.words).length > L.sentencePinyin) {
        issues.push({
          path: `sentences[${i}].(pinyin join)`,
          constraint: 'maxLength',
          kind: 'tooLong',
        });
      }
    });
  }

  return toValidation(dto as BreakdownResult, issues);
}
