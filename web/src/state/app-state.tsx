import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Job, JobStatus } from "@/types";
import { jobs } from "@/data/mock";

type StatusFilter = JobStatus | "ALL";

interface AppState {
  selectedId: string;
  setSelectedId: (id: string) => void;
  query: string;
  setQuery: (value: string) => void;
  status: StatusFilter;
  setStatus: (value: StatusFilter) => void;
  selectedJob: Job;
  filteredJobs: Job[];
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState(jobs[0].id);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");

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
  }, [query, status]);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === selectedId) ?? jobs[0],
    [selectedId],
  );

  const value = useMemo(
    () => ({
      selectedId,
      setSelectedId,
      query,
      setQuery,
      status,
      setStatus,
      selectedJob,
      filteredJobs,
    }),
    [selectedId, query, status, selectedJob, filteredJobs],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
