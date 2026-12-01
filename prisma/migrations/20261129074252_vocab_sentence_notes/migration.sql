-- AlterTable
ALTER TABLE "vocab_sentences" ADD COLUMN     "notes" VARCHAR(500)[] DEFAULT ARRAY[]::VARCHAR(500)[];
