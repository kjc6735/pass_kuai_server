import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ANALYZE_RESULT_LIMITS } from '../constants/analyze';
import { SyllableDto } from './analyze-result.validator';
import {
  comparableText,
  LlmOutputValidation,
  NullAsMissing,
  parseLlmOutput,
  toValidation,
  Trim,
  TrimmedList,
} from './llm-output';
import { FeedbackResult } from './types/analyze.result';

const L = ANALYZE_RESULT_LIMITS;

class SentenceCorrectionDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.sentence)
  sentence: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.correctionReason)
  reason: string;

  @NullAsMissing()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(L.sentence)
  @ValidateNested({ each: true })
  @Type(() => SyllableDto)
  syllables?: SyllableDto[];
}

function syllablesMatch(correction: SentenceCorrectionDto): boolean {
  const hanzi = (correction.syllables ?? []).map((s) => s.hanzi).join('');
  return comparableText(hanzi) === comparableText(correction.sentence);
}

class SentenceFeedbackDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(L.sentence)
  sentence: string;

  @NullAsMissing()
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => SentenceCorrectionDto)
  correction?: SentenceCorrectionDto;

  @Expose()
  @TrimmedList()
  @IsArray()
  @ArrayMaxSize(L.notesPerSentence)
  @IsString({ each: true })
  @MaxLength(L.note, { each: true })
  notes: string[];
}

class FeedbackResultDto {
  @IsArray()
  @ArrayMaxSize(L.sentences)
  @ValidateNested({ each: true })
  @Type(() => SentenceFeedbackDto)
  sentences: SentenceFeedbackDto[];
}

export function validateFeedbackResult(
  raw: unknown,
): LlmOutputValidation<FeedbackResult> {
  const { dto, issues } = parseLlmOutput(FeedbackResultDto, raw);

  if (dto && issues.length === 0) {
    for (const s of dto.sentences) {
      const unchanged =
        s.correction &&
        comparableText(s.correction.sentence) === comparableText(s.sentence);
      if (!s.correction || unchanged) {
        delete s.correction;
      } else if (!syllablesMatch(s.correction)) {
        delete s.correction.syllables;
      }
    }
  }

  return toValidation(dto as FeedbackResult, issues);
}
