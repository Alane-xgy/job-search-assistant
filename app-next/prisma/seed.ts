import { PrismaClient } from "@prisma/client";
import { seedAll } from "./seed-data";

// Seed the local DB with deterministic baseline data.
// Re-running this script clears and recreates the seeded tables.
const prisma = new PrismaClient();

async function main() {
  await seedAll(prisma);

  const [
    jobCount,
    resumeVersionCount,
    projectExperienceCount,
    skillTagCount,
    analysisKeywordCount,
    analysisRecommendationCount,
    analysisCitationCount,
    upcomingInterviewCount,
    interviewQuestionCount,
    interviewFocusItemCount,
    reviewRecordCount,
    reviewQuestionCount,
    improvementItemCount,
  ] = await Promise.all([
    prisma.job.count(),
    prisma.resumeVersion.count(),
    prisma.projectExperience.count(),
    prisma.skillTag.count(),
    prisma.analysisKeyword.count(),
    prisma.analysisRecommendation.count(),
    prisma.analysisCitation.count(),
    prisma.upcomingInterview.count(),
    prisma.interviewQuestion.count(),
    prisma.interviewFocusItem.count(),
    prisma.reviewRecord.count(),
    prisma.reviewQuestion.count(),
    prisma.improvementItem.count(),
  ]);

  console.log(
    `Seeded ${jobCount} jobs, ${resumeVersionCount} resume versions, ${projectExperienceCount} project experiences, ${skillTagCount} skill tags, ${analysisKeywordCount} analysis keywords, ${analysisRecommendationCount} analysis recommendations, ${analysisCitationCount} analysis citations, ${upcomingInterviewCount} upcoming interviews, ${interviewQuestionCount} interview questions, ${interviewFocusItemCount} interview focus items, ${reviewRecordCount} review records, ${reviewQuestionCount} review questions, ${improvementItemCount} improvement items.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
