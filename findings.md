# Findings

## Resume Persistence Baseline Context

- Current branch is `master` and is synced with `origin/master`.
- `app-next/` is the active app; root static files and `web/` are historical references.
- `Job` already has a working persistence pattern: Prisma model, API route handlers, serializer/validator helper, isolated API verification, and build verification.
- `/resume` still reads `resumeVersions`, `projectExperiences`, and `skillTags` directly from `app-next/src/data/mock.ts`.
- The next low-risk persistence slice should reuse the Job pattern and avoid upload parsing, AI calls, auth, or UI redesign.

## Workspace

- Current workspace: `C:\Users\Alane\Documents\求职`.
- Repository is effectively empty except for `.git`.
- Git has no tracked project files yet.
- Node is available: `v24.18.0`.
- npm is available: `11.18.0`.

## Source Direction

- Existing Codex thread `019f28e8-01ac-7131-b634-f453c4165efc` produced a project plan and style guide.
- Project plan: AI internship job-search assistant with job tracking, resume/JD ingestion, AI analysis, RAG evidence, and interview prep.
- Style guide: light production SaaS UI, precise spacing, restrained blue, graphite text, structured AI/RAG panels, evidence cards instead of chat bubbles.

## Prototype Strategy

- Static HTML/CSS/JS is the fastest reliable route for a high-quality presentation prototype in an empty repo.
- The prototype should demonstrate product value before backend work: dashboard shell, job pipeline, selected job details, AI match analysis, RAG evidence, and interview actions.
- Phase 1 now covers five clickable pages: job tracking, resume library, AI analysis, interview prep, and review notes.
- Generated page images are design references; the working prototype must keep the content as real HTML/CSS/JS so later backend functions can attach to it.
