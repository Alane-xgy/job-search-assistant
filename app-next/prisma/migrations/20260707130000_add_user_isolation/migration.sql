-- User data isolation layer.
--
-- NOT authentication: the current user is declared via the (forgeable)
-- x-user-id header (src/lib/current-user.ts). This migration only partitions
-- data by userId; verifying identity is a later slice.
--
-- SQLite backfills existing rows automatically because every added column is
-- NOT NULL DEFAULT 'default_user'. That literal must stay in sync with
-- DEFAULT_USER_ID (src/lib/current-user.ts) and the seed default user.

-- CreateTable: the default isolation owner. Insert it first so header-less /
-- pre-existing data keeps resolving to a real user row.
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "User" ("id", "name") VALUES ('default_user', '默认用户');

-- AddColumn + backfill: every business table gains userId, existing rows
-- default to 'default_user'.
ALTER TABLE "Job" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "ResumeVersion" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "ProjectExperience" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "SkillTag" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "AnalysisKeyword" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "AnalysisRecommendation" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "AnalysisCitation" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "UpcomingInterview" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "InterviewQuestion" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "InterviewFocusItem" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "ReviewRecord" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "ReviewQuestion" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "ImprovementItem" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';
ALTER TABLE "EvidenceChunk" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default_user';

-- CreateIndex
CREATE INDEX "Job_userId_idx" ON "Job"("userId");
CREATE INDEX "ResumeVersion_userId_idx" ON "ResumeVersion"("userId");
CREATE INDEX "ProjectExperience_userId_idx" ON "ProjectExperience"("userId");
CREATE INDEX "SkillTag_userId_idx" ON "SkillTag"("userId");
CREATE INDEX "AnalysisKeyword_userId_idx" ON "AnalysisKeyword"("userId");
CREATE INDEX "AnalysisRecommendation_userId_idx" ON "AnalysisRecommendation"("userId");
CREATE INDEX "AnalysisCitation_userId_idx" ON "AnalysisCitation"("userId");
CREATE INDEX "UpcomingInterview_userId_idx" ON "UpcomingInterview"("userId");
CREATE INDEX "InterviewQuestion_userId_idx" ON "InterviewQuestion"("userId");
CREATE INDEX "InterviewFocusItem_userId_idx" ON "InterviewFocusItem"("userId");
CREATE INDEX "ReviewRecord_userId_idx" ON "ReviewRecord"("userId");
CREATE INDEX "ReviewQuestion_userId_idx" ON "ReviewQuestion"("userId");
CREATE INDEX "ImprovementItem_userId_idx" ON "ImprovementItem"("userId");
CREATE INDEX "EvidenceChunk_userId_idx" ON "EvidenceChunk"("userId");
