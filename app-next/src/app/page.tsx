"use client";

import { useAppState } from "@/state/app-state";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/app/StatusBadge";
import { PipelineLanes } from "@/components/app/PipelineLanes";
import { statusFilters, statusLabels } from "@/data/mock";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const {
    filteredJobs,
    selectedId,
    setSelectedId,
    selectedJob,
    status,
    setStatus,
    loading,
    error,
    refresh,
    openEdit,
    deleteJob,
  } = useAppState();

  async function handleDelete(id: string, title: string) {
    if (!window.confirm(`确定删除「${title}」？此操作不可撤销。`)) return;
    try {
      await deleteJob(id);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "删除失败");
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4">
        <PipelineLanes />
        <Card className="p-[18px] text-[13px] text-ink-muted">正在加载岗位…</Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid gap-4">
        <Card className="p-[18px]">
          <p className="m-0 text-[13px] text-danger">加载失败：{error}</p>
          <div className="mt-3">
            <Button variant="secondary" onClick={() => void refresh()}>
              重试
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <PipelineLanes />

      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {statusFilters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatus(filter.value)}
                className={cn(
                  "min-h-7 rounded-chip px-2.5 text-xs font-[600] transition-colors",
                  status === filter.value
                    ? "bg-primary-soft text-primary"
                    : "bg-surface-soft text-ink-muted hover:text-ink",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-ink-muted">共 {filteredJobs.length} 个岗位</span>
        </div>
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.9fr)_minmax(420px,1.1fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Job list */}
        <Card className="min-h-[520px] p-[18px]">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">岗位列表</h2>
          <div className="mt-3.5 grid gap-2">
            {filteredJobs.length === 0 ? (
              <div className="rounded-panel border border-dashed border-border p-[18px] text-[13px] leading-[21px] text-ink-muted">
                没有找到匹配岗位。换个关键词或状态试试。
              </div>
            ) : (
              filteredJobs.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedId(job.id)}
                  className={cn(
                    "grid w-full grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-panel border p-3 text-left transition-all hover:-translate-y-px",
                    job.id === selectedId
                      ? "border-primary/25 bg-[#f8fbff]"
                      : "border-transparent bg-white hover:border-primary/25 hover:bg-[#f8fbff]",
                  )}
                >
                  <div>
                    <div className="mb-1 text-sm font-[650]">{job.title}</div>
                    <div className="flex flex-wrap gap-2 text-xs leading-[18px] text-ink-muted">
                      <span>{job.company}</span>
                      <span>{job.city}</span>
                      <span>{statusLabels[job.status]}</span>
                    </div>
                  </div>
                  <span className="self-start rounded-chip bg-primary-soft px-2 py-[5px] text-xs font-bold text-primary">
                    {job.matchScore}%
                  </span>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Detail panel */}
        <Card className="min-h-[520px] p-[18px]">
          {selectedJob === null ? (
            <div className="flex h-full min-h-[480px] items-center justify-center text-[13px] text-ink-muted">
              选择左侧岗位查看详情。
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="m-0 text-[18px] font-[650] leading-[26px]">{selectedJob.title}</h2>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[13px] text-ink-muted">
                    <span className="border-r border-border-subtle pr-2">{selectedJob.company}</span>
                    <span className="border-r border-border-subtle pr-2">{selectedJob.city}</span>
                    <span>{selectedJob.salary}</span>
                  </div>
                </div>
                <StatusBadge status={selectedJob.status} />
              </div>

              <div className="mt-5 rounded-panel bg-surface-soft p-4">
                <span className="text-xs font-[600] text-ink-muted">岗位描述</span>
                <p className="m-0 mt-2 text-sm leading-[23px] text-ink-muted">{selectedJob.jd}</p>
              </div>

              <div className="mt-[18px] rounded-panel border border-border-subtle bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="m-0 text-base font-[650] leading-6">AI 匹配简报</h3>
                  <Badge variant="ai">RAG</Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 max-[560px]:grid-cols-1">
                  <div>
                    <span className="text-xs font-[600] text-ink-muted">优势</span>
                    <ul className="m-0 mt-2 grid list-none gap-2 p-0">
                      {selectedJob.strengths.map((item, i) => (
                        <li
                          key={i}
                          className="rounded-panel bg-surface-soft p-2.5 text-[13px] leading-5 text-ink-muted"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="text-xs font-[600] text-ink-muted">风险</span>
                    <ul className="m-0 mt-2 grid list-none gap-2 p-0">
                      {selectedJob.risks.map((item, i) => (
                        <li
                          key={i}
                          className="rounded-panel bg-surface-soft p-2.5 text-[13px] leading-5 text-ink-muted"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex gap-2.5">
                <Button onClick={() => openEdit(selectedJob)}>编辑岗位</Button>
                <Button
                  variant="secondary"
                  onClick={() => void handleDelete(selectedJob.id, selectedJob.title)}
                >
                  删除
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
