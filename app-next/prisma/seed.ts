import { PrismaClient } from "@prisma/client";
import { seedAll } from "./seed-data";

// Seed the local DB with deterministic baseline data.
// Re-running this script clears and recreates the seeded tables.
const prisma = new PrismaClient();

async function main() {
  await seedAll(prisma);

  const [jobCount, resumeVersionCount, projectExperienceCount, skillTagCount] =
    await Promise.all([
      prisma.job.count(),
      prisma.resumeVersion.count(),
      prisma.projectExperience.count(),
      prisma.skillTag.count(),
    ]);

  console.log(
    `Seeded ${jobCount} jobs, ${resumeVersionCount} resume versions, ${projectExperienceCount} project experiences, ${skillTagCount} skill tags.`,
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
