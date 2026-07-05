"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ProjectExperience, ResumeVersion } from "@/types";
import type { ResumeData } from "@/lib/resume-data";
import { cn } from "@/lib/utils";

interface EditableResumeVersion extends ResumeVersion {
  key: string;
}

interface EditableProjectExperience {
  key: string;
  title: string;
  detail: string;
  tagsText: string;
}

interface ResumeDraft {
  resumeVersions: EditableResumeVersion[];
  projectExperiences: EditableProjectExperience[];
  skillTagsText: string;
}

interface ResumeEditorProps {
  initialData: ResumeData;
  loadError: string | null;
}

type ResumeVersionField = keyof ResumeVersion;
type ProjectExperienceField = keyof Omit<EditableProjectExperience, "key">;

const labelClass = "text-xs font-[600] text-ink-muted";
const textareaClass =
  "w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white";

function createDraft(data: ResumeData): ResumeDraft {
  return {
    resumeVersions: data.resumeVersions.map((version, index) => ({
      ...version,
      key: `version-${index}`,
    })),
    projectExperiences: data.projectExperiences.map((experience, index) => ({
      key: `project-${index}`,
      title: experience.title,
      detail: experience.detail,
      tagsText: experience.tags.join(", "),
    })),
    skillTagsText: data.skillTags.join(", "),
  };
}

function splitTags(value: string): string[] {
  return value
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function draftToPayload(draft: ResumeDraft): ResumeData {
  return {
    resumeVersions: draft.resumeVersions.map(({ key: _key, ...version }) => version),
    projectExperiences: draft.projectExperiences.map((experience) => ({
      title: experience.title,
      detail: experience.detail,
      tags: splitTags(experience.tagsText),
    })),
    skillTags: splitTags(draft.skillTagsText),
  };
}

function skillTone(index: number): string {
  if (index % 3 === 0) return "bg-ai-soft text-ai";
  if (index % 4 === 3) return "bg-success-soft text-success";
  return "bg-primary-soft text-primary";
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-control border border-dashed border-border bg-surface-soft px-3 py-5 text-center text-[13px] text-ink-muted">
      {children}
    </div>
  );
}

export function ResumeEditor({ initialData, loadError }: ResumeEditorProps) {
  const router = useRouter();
  const keyCounter = useRef(0);
  const [displayData, setDisplayData] = useState<ResumeData>(initialData);
  const [draft, setDraft] = useState<ResumeDraft>(() => createDraft(initialData));
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayData(initialData);
    if (!editing) {
      setDraft(createDraft(initialData));
    }
  }, [initialData]);

  function nextKey(prefix: string): string {
    keyCounter.current += 1;
    return `${prefix}-new-${keyCounter.current}`;
  }

  function startEditing() {
    setSaveError(null);
    setDraft(createDraft(displayData));
    setEditing(true);
  }

  function cancelEditing() {
    setSaveError(null);
    setDraft(createDraft(displayData));
    setEditing(false);
  }

  function addVersion() {
    setDraft((current) => ({
      ...current,
      resumeVersions: [
        ...current.resumeVersions,
        {
          key: nextKey("version"),
          name: "",
          target: "",
          score: "",
          updated: "",
          status: "",
        },
      ],
    }));
  }

  function updateVersion(index: number, field: ResumeVersionField, value: string) {
    setDraft((current) => ({
      ...current,
      resumeVersions: current.resumeVersions.map((version, versionIndex) =>
        versionIndex === index ? { ...version, [field]: value } : version,
      ),
    }));
  }

  function removeVersion(index: number) {
    setDraft((current) => ({
      ...current,
      resumeVersions: current.resumeVersions.filter((_, versionIndex) => versionIndex !== index),
    }));
  }

  function addProject() {
    setDraft((current) => ({
      ...current,
      projectExperiences: [
        ...current.projectExperiences,
        {
          key: nextKey("project"),
          title: "",
          detail: "",
          tagsText: "",
        },
      ],
    }));
  }

  function updateProject(index: number, field: ProjectExperienceField, value: string) {
    setDraft((current) => ({
      ...current,
      projectExperiences: current.projectExperiences.map((project, projectIndex) =>
        projectIndex === index ? { ...project, [field]: value } : project,
      ),
    }));
  }

  function removeProject(index: number) {
    setDraft((current) => ({
      ...current,
      projectExperiences: current.projectExperiences.filter(
        (_, projectIndex) => projectIndex !== index,
      ),
    }));
  }

  async function saveDraft() {
    setSaveError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftToPayload(draft)),
      });
      const payload = (await response.json().catch(() => null)) as
        | (ResumeData & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "保存失败");
      }

      const saved = payload as ResumeData;
      setDisplayData(saved);
      setDraft(createDraft(saved));
      setEditing(false);
      router.refresh();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  const versions = displayData.resumeVersions;
  const projects = displayData.projectExperiences;
  const skillTags = displayData.skillTags;

  return (
    <div className="grid gap-4">
      {loadError ? (
        <Card className="border border-danger/30 bg-danger-soft p-[18px] text-[13px] font-[650] text-danger">
          {loadError}
        </Card>
      ) : null}

      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="m-0 text-[18px] font-[650] leading-[26px]">简历版本</h2>
            <Badge variant="ai">Profile</Badge>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {editing ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={cancelEditing}
                  disabled={submitting}
                >
                  <X className="h-4 w-4" />
                  取消
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={saveDraft}
                  disabled={submitting}
                  className={cn(submitting && "opacity-70")}
                >
                  <Save className="h-4 w-4" />
                  {submitting ? "保存中..." : "保存"}
                </Button>
              </>
            ) : (
              <Button type="button" variant="secondary" onClick={startEditing}>
                <Pencil className="h-4 w-4" />
                编辑
              </Button>
            )}
          </div>
        </div>

        {saveError ? (
          <p className="m-0 mt-3 rounded-control bg-danger-soft px-3 py-2 text-[13px] font-[600] text-danger">
            {saveError}
          </p>
        ) : null}

        <div className="mt-3.5 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>版本</TableHead>
                <TableHead>投递方向</TableHead>
                <TableHead>匹配</TableHead>
                <TableHead>更新</TableHead>
                <TableHead>状态</TableHead>
                {editing ? <TableHead className="w-[52px] text-right">操作</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {editing
                ? draft.resumeVersions.map((item, index) => (
                    <TableRow key={item.key}>
                      <TableCell className="min-w-[150px]">
                        <Input
                          value={item.name}
                          onChange={(event) => updateVersion(index, "name", event.target.value)}
                          placeholder="AI 应用方向"
                        />
                      </TableCell>
                      <TableCell className="min-w-[180px]">
                        <Input
                          value={item.target}
                          onChange={(event) => updateVersion(index, "target", event.target.value)}
                          placeholder="算法 / 前端实习"
                        />
                      </TableCell>
                      <TableCell className="min-w-[110px]">
                        <Input
                          value={item.score}
                          onChange={(event) => updateVersion(index, "score", event.target.value)}
                          placeholder="92%"
                        />
                      </TableCell>
                      <TableCell className="min-w-[130px]">
                        <Input
                          value={item.updated}
                          onChange={(event) => updateVersion(index, "updated", event.target.value)}
                          placeholder="2026-07-06"
                        />
                      </TableCell>
                      <TableCell className="min-w-[110px]">
                        <Input
                          value={item.status}
                          onChange={(event) => updateVersion(index, "status", event.target.value)}
                          placeholder="主推"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeVersion(index)}
                          aria-label="删除简历版本"
                          title="删除简历版本"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                : versions.map((item) => (
                    <TableRow key={item.name}>
                      <TableCell className="font-[650] text-ink">{item.name}</TableCell>
                      <TableCell>{item.target}</TableCell>
                      <TableCell>{item.score}</TableCell>
                      <TableCell>{item.updated}</TableCell>
                      <TableCell>{item.status}</TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>

        {editing ? (
          <div className="mt-3 flex justify-start">
            <Button type="button" variant="secondary" size="sm" onClick={addVersion}>
              <Plus className="h-4 w-4" />
              新增版本
            </Button>
          </div>
        ) : null}
      </Card>

      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">项目经历</h2>
          {editing ? (
            <Button type="button" variant="secondary" size="sm" onClick={addProject}>
              <Plus className="h-4 w-4" />
              新增项目
            </Button>
          ) : null}
        </div>

        {editing ? (
          <div className="mt-3.5 grid gap-3">
            {draft.projectExperiences.length === 0 ? (
              <EmptyState>暂无项目经历</EmptyState>
            ) : null}
            {draft.projectExperiences.map((item, index) => (
              <div
                key={item.key}
                className="grid gap-3 rounded-control border border-border bg-white p-3.5"
              >
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`project-title-${item.key}`}>
                      项目名称
                    </label>
                    <Input
                      id={`project-title-${item.key}`}
                      value={item.title}
                      onChange={(event) => updateProject(index, "title", event.target.value)}
                      placeholder="AI 求职助手"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeProject(index)}
                      aria-label="删除项目经历"
                      title="删除项目经历"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <label className={labelClass} htmlFor={`project-detail-${item.key}`}>
                    项目描述
                  </label>
                  <textarea
                    id={`project-detail-${item.key}`}
                    value={item.detail}
                    onChange={(event) => updateProject(index, "detail", event.target.value)}
                    rows={3}
                    className={textareaClass}
                    placeholder="概括职责、结果和可验证产出"
                  />
                </div>
                <div className="grid gap-1.5">
                  <label className={labelClass} htmlFor={`project-tags-${item.key}`}>
                    项目标签
                  </label>
                  <Input
                    id={`project-tags-${item.key}`}
                    value={item.tagsText}
                    onChange={(event) => updateProject(index, "tagsText", event.target.value)}
                    placeholder="RAG, Next.js, Prisma"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.length === 0 ? <EmptyState>暂无项目经历</EmptyState> : null}
            {projects.map((item: ProjectExperience) => (
              <article
                key={item.title}
                className="min-h-[160px] rounded-control border border-border bg-white p-3.5"
              >
                <h3 className="m-0 text-base font-[650] leading-6">{item.title}</h3>
                <p className="m-0 mt-2 text-[13px] leading-[21px] text-ink-muted">
                  {item.detail}
                </p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-chip bg-primary-soft px-[9px] py-[5px] text-xs font-[650] text-primary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-[18px]">
        <h2 className="m-0 text-[18px] font-[650] leading-[26px]">技能标签</h2>
        {editing ? (
          <div className="mt-3.5 grid gap-1.5">
            <label className={labelClass} htmlFor="skill-tags">
              标签
            </label>
            <Input
              id="skill-tags"
              value={draft.skillTagsText}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  skillTagsText: event.target.value,
                }))
              }
              placeholder="React, TypeScript, Prisma"
            />
          </div>
        ) : (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {skillTags.length === 0 ? <EmptyState>暂无技能标签</EmptyState> : null}
            {skillTags.map((tag, index) => (
              <span
                key={tag}
                className={`rounded-chip px-[9px] py-[5px] text-xs font-[650] ${skillTone(index)}`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
