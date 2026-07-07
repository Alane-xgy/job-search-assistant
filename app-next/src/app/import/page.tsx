import { ImportWorkbench } from "./ImportWorkbench";

// The import flow only produces previews and calls existing write endpoints; it
// holds no server-loaded data itself, but stays dynamic to avoid being frozen
// into a static build alongside the DB-backed pages it feeds.
export const dynamic = "force-dynamic";

export default function ImportPage() {
  return <ImportWorkbench />;
}
