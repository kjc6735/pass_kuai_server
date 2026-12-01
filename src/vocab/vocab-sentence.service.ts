import { Injectable } from '@nestjs/common';
import { AnalysisResultService } from '../analyze/analysis-result.service';
import { sentencePinyin } from '../analyze/analyze-result.validator';
import { AnalyzeService } from '../analyze/analyze.service';
import { comparableText } from '../analyze/llm-output';
import type {
  SentenceBreakdown,
  Syllable,
} from '../analyze/types/analyze.result';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../constants/error-code';
import { PAGE_LIMIT_DEFAULT } from '../constants/vocab';
import { PrismaService } from '../database/prisma.service';
import {
  Prisma,
  VocabSentence,
  VocabSentenceWord,
} from '../generated/prisma/client';
import { afterCursor, toPage } from '../utils/page-cursor';
import { isUniqueViolation } from '../utils/prisma-error';
import { SaveSentenceRequestDto } from './dtos/save-sentence.request.dto';
import {
  SaveSentenceResult,
  VocabSentenceItem,
  VocabSentenceList,
} from './types/vocab-sentence';

type SentenceToSave = SentenceBreakdown & { notes: string[] };

export const WITH_WORDS = {
  words: { orderBy: { position: 'asc' } },
} satisfies Prisma.VocabSentenceInclude;

export type SentenceRow = VocabSentence & { words: VocabSentenceWord[] };

@Injectable()
export class VocabSentenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analyses: AnalysisResultService,
    private readonly analyzer: AnalyzeService,
  ) {}

  async list(
    userId: string,
    { cursor, limit = PAGE_LIMIT_DEFAULT }: { cursor?: string; limit?: number },
  ): Promise<VocabSentenceList> {
    const rows = await this.prisma.vocabSentence.findMany({
      where: { userId, ...afterCursor(cursor) },
      orderBy: [{ savedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: WITH_WORDS,
    });
    return toPage(rows, limit, toSentenceItem);
  }

  async saveFromAnalysis(
    userId: string,
    { analysisId, sentenceIndex }: SaveSentenceRequestDto,
  ): Promise<SaveSentenceResult> {
    const result = await this.analyses.findForUser(userId, analysisId);
    const source = result?.sentences[sentenceIndex];
    if (!source) throw new AppException(ErrorCode.NOT_FOUND);

    if (!source.correction) {
      return {
        ...(await this.insert(userId, analysisId, source)),
        corrected: false,
      };
    }

    const sentence = source.correction.sentence;
    const existing = await this.findBySentence(userId, sentence);
    if (existing) {
      return {
        item: toSentenceItem(existing),
        created: false,
        corrected: true,
      };
    }
    const target = await this.analyzeCorrection(userId, sentence);
    return {
      ...(await this.insert(userId, analysisId, {
        ...target,
        notes: source.notes,
      })),
      corrected: true,
    };
  }

  private async analyzeCorrection(
    userId: string,
    sentence: string,
  ): Promise<SentenceBreakdown> {
    const { sentences } = await this.analyzer.breakdownSentence({
      sentence,
      userId,
    });
    const words = sentences.flatMap((s) => s.words);
    const covered = comparableText(words.map((w) => w.text).join(''));
    if (covered !== comparableText(sentence)) {
      throw new AppException(ErrorCode.ANALYZE_FAILED);
    }
    return {
      sentence,
      translation: sentences.map((s) => s.translation).join(' '),
      words,
    };
  }

  private findBySentence(userId: string, sentence: string) {
    return this.prisma.vocabSentence.findUnique({
      where: { userId_sentence: { userId, sentence } },
      include: WITH_WORDS,
    });
  }

  private async insert(
    userId: string,
    analysisId: string,
    sentence: SentenceToSave,
  ): Promise<Omit<SaveSentenceResult, 'corrected'>> {
    try {
      const row = await this.prisma.vocabSentence.create({
        data: {
          userId,
          sentence: sentence.sentence,
          translation: sentence.translation,
          pinyin: sentencePinyin(sentence.words),
          notes: sentence.notes,
          sourceAnalysisId: analysisId,
          words: {
            create: sentence.words.map((w, position) => ({
              position,
              word: w.text,
              pinyin: w.pinyin,
              meaning: w.meaning,
              pos: w.pos ?? null,
              syllables: w.syllables as unknown as Prisma.InputJsonValue,
            })),
          },
        },
        include: WITH_WORDS,
      });
      return { item: toSentenceItem(row), created: true };
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
    }
    const existing = await this.findBySentence(userId, sentence.sentence);
    if (!existing) throw new AppException(ErrorCode.INTERNAL);
    return { item: toSentenceItem(existing), created: false };
  }

  async remove(userId: string, id: bigint): Promise<void> {
    const { count } = await this.prisma.vocabSentence.deleteMany({
      where: { id, userId },
    });
    if (count === 0) throw new AppException(ErrorCode.NOT_FOUND);
  }
}

export function toSentenceItem(row: SentenceRow): VocabSentenceItem {
  return {
    id: Number(row.id),
    sentence: row.sentence,
    translation: row.translation,
    pinyin: row.pinyin,
    notes: row.notes,
    words: row.words.map((w) => ({
      position: w.position,
      text: w.word,
      pinyin: w.pinyin,
      meaning: w.meaning,
      ...(w.pos !== null && { pos: w.pos }),
      syllables: w.syllables as unknown as Syllable[],
    })),
    cardSuspended: row.cardSuspendedAt !== null,
    dictationSuspended: row.dictationSuspendedAt !== null,
    savedAt: row.savedAt.toISOString(),
  };
}
