import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppLayout } from "@/components/app/AppLayout";
import { Dashboard } from "@/pages/Dashboard";
import { Resume } from "@/pages/Resume";
import { Analysis } from "@/pages/Analysis";
import { Interview } from "@/pages/Interview";
import { Review } from "@/pages/Review";
import { AppStateProvider } from "@/state/app-state";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "resume", element: <Resume /> },
      { path: "analysis", element: <Analysis /> },
      { path: "interview", element: <Interview /> },
      { path: "review", element: <Review /> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  return (
    <AppStateProvider>
      <RouterProvider router={router} />
    </AppStateProvider>
  );
}
