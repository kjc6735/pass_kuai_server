export interface Syllable {
  hanzi: string;
  pinyin: string;
  tone: number;
}

export interface Word {
  text: string;
  pinyin: string;
  meaning: string;
  pos?: string;
  syllables: Syllable[];
}

export interface SentenceBreakdown {
  sentence: string;
  translation: string;
  words: Word[];
}

export interface BreakdownResult {
  sentences: SentenceBreakdown[];
}

export interface SentenceCorrection {
  sentence: string;
  reason: string;
  syllables?: Syllable[];
}

export interface SentenceFeedback {
  sentence: string;
  correction?: SentenceCorrection;
  notes: string[];
}

export interface FeedbackResult {
  sentences: SentenceFeedback[];
}

export interface SentenceAnalysis extends SentenceBreakdown {
  correction?: SentenceCorrection;
  notes: string[];
}

export interface AnalyzeResult {
  sentences: SentenceAnalysis[];
}

export interface AnalyzeSentenceResponse extends AnalyzeResult {
  analysisId: string;
}
