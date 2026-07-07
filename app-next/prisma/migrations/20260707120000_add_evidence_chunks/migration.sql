-- AlterTable: add RAG traceability columns to AnalysisCitation.
ALTER TABLE "AnalysisCitation" ADD COLUMN "sourceId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AnalysisCitation" ADD COLUMN "sourceType" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "EvidenceChunk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "sourceRef" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "keywords" TEXT NOT NULL DEFAULT '[]',
    "jobId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "EvidenceChunk_jobId_idx" ON "EvidenceChunk"("jobId");

-- CreateIndex
CREATE INDEX "EvidenceChunk_sourceType_idx" ON "EvidenceChunk"("sourceType");
