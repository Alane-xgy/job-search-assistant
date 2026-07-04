"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Job, JobStatus } from "@/types";

type StatusFilter = JobStatus | "ALL";

// Payload for create/update. The AI-composed arrays are optional so the simple
// job form can omit them; the API defaults them to empty on create and leaves
// them untouched on a PATCH that doesn't include them.
export type JobInput = Partial<Omit<Job, "id">> & {
  title: string;
  company: string;
  city: string;
};

interface AppState {
  jobs: Job[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;

  selectedId: string | null;
  setSelectedId: (id: string) => void;
  query: string;
  setQuery: (value: string) => void;
  status: StatusFilter;
  setStatus: (value: StatusFilter) => void;
  selectedJob: Job | null;
  filteredJobs: Job[];

  createJob: (input: JobInput) => Promise<void>;
  updateJob: (id: string, input: Partial<JobInput>) => Promise<void>;
  deleteJob: (id: string) => Promise<void>;

  // Create/edit modal. `editing` null while open means "create new".
  modalOpen: boolean;
  editing: Job | null;
  openCreate: () => void;
  openEdit: (job: Job) => void;
  closeModal: () => void;
}

const AppStateContext = createContext<AppState | null>(null);

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (body && typeof body.error === "string") return body.error;
  } catch {
    // fall through
  }
  return `请求失败（${res.status}）`;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Job | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/jobs");
      if (!res.ok) throw new Error(await readError(res));
      const data = (await res.json()) as { jobs: Job[] };
      setJobs(data.jobs);
      // Keep the current selection if it still exists, else fall back to first.
      setSelectedId((prev) =>
        prev && data.jobs.some((j) => j.id === prev)
          ? prev
          : data.jobs[0]?.id ?? null,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载岗位失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createJob = useCallback(
    async (input: JobInput) => {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error(await readError(res));
      const { job } = (await res.json()) as { job: Job };
      setJobs((prev) => [...prev, job]);
      setSelectedId(job.id);
    },
    [],
  );

  const updateJob = useCallback(
    async (id: string, input: Partial<JobInput>) => {
      const res = await fetch(`/api/jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error(await readError(res));
      const { job } = (await res.json()) as { job: Job };
      setJobs((prev) => prev.map((j) => (j.id === id ? job : j)));
    },
    [],
  );

  const deleteJob = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await readError(res));
      setJobs((prev) => {
        const next = prev.filter((j) => j.id !== id);
        setSelectedId((cur) => (cur === id ? next[0]?.id ?? null : cur));
        return next;
      });
    },
    [],
  );

  const openCreate = useCallback(() => {
    setEditing(null);
    setModalOpen(true);
  }, []);
  const openEdit = useCallback((job: Job) => {
    setEditing(job);
    setModalOpen(true);
  }, []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesQuery = [job.title, job.company, job.city, job.jd]
        .join(" ")
        .toLowerCase()
        .includes(q);
      const matchesStatus = status === "ALL" || job.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [jobs, query, status]);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === selectedId) ?? null,
    [jobs, selectedId],
  );

  const value = useMemo(
    () => ({
      jobs,
      loading,
      error,
      refresh,
      selectedId,
      setSelectedId,
      query,
      setQuery,
      status,
      setStatus,
      selectedJob,
      filteredJobs,
      createJob,
      updateJob,
      deleteJob,
      modalOpen,
      editing,
      openCreate,
      openEdit,
      closeModal,
    }),
    [
      jobs,
      loading,
      error,
      refresh,
      selectedId,
      query,
      status,
      selectedJob,
      filteredJobs,
      createJob,
      updateJob,
      deleteJob,
      modalOpen,
      editing,
      openCreate,
      openEdit,
      closeModal,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
