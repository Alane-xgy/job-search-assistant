import { PrismaClient } from "@prisma/client";
import { jobs } from "../src/data/mock";

// Seed the DB with the original mock jobs, preserving their dashboard order.
// Idempotent: clears the Job table first so re-running gives a clean baseline.
const prisma = new PrismaClient();

async function main() {
  await prisma.job.deleteMany();

  for (const [index, job] of jobs.entries()) {
    await prisma.job.create({
      data: {
        title: job.title,
        company: job.company,
        city: job.city,
        salary: job.salary,
        status: job.status,
        matchScore: job.matchScore,
        jd: job.jd,
        summary: job.summary,
        strengths: JSON.stringify(job.strengths),
        risks: JSON.stringify(job.risks),
        evidence: JSON.stringify(job.evidence),
        prep: JSON.stringify(job.prep),
        sortOrder: index,
      },
    });
  }

  const count = await prisma.job.count();
  console.log(`Seeded ${count} jobs.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
