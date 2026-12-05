import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, Route, Routes, Link, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import "./styles.css";
import { api } from "./api";
import type { ProviderStatus } from "../shared/api";
import { HomePage } from "./pages/Home";
import { OnboardingPage } from "./pages/Onboarding";
import { SessionPage } from "./pages/Session";
import { DebriefPage } from "./pages/Debrief";
import { ProgressPage } from "./pages/Progress";
import { PlaybookPage } from "./pages/Playbook";
import { ResourcesPage } from "./pages/Resources";
import { WorkJournalPage } from "./pages/WorkJournal";
import { HistoryPage, TranscriptPage } from "./pages/History";
import { SettingsPage } from "./pages/Settings";

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

function Shell({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  const status = useQuery({ queryKey: ["status"], queryFn: () => api.get<{ provider: ProviderStatus }>("/api/status") });
  if (loc.pathname.startsWith("/session/")) return <>{children}</>;
  const links: [string, string][] = [
    ["/", "Home"],
    ["/progress", "Progress"],
    ["/playbook", "Playbook"],
    ["/resources", "Resources"],
    ["/work", "Work journal"],
    ["/history", "History"],
  ];
  return (
    <div className="shell">
      <nav className="topnav" aria-label="Main">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden>
            SQ
          </span>
          StaffQuest
        </Link>
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `nav${isActive ? " active" : ""}`}>
            {label}
          </NavLink>
        ))}
        <span className="spacer" />
        {status.data?.provider.mode === "scripted" && <span className="chip warn">Offline mode</span>}
        <NavLink to="/settings" className={({ isActive }) => `nav${isActive ? " active" : ""}`} aria-label="Settings">
          Settings
        </NavLink>
      </nav>
      {children}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Shell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/welcome" element={<OnboardingPage />} />
            <Route path="/session/:id" element={<SessionPage />} />
            <Route path="/debrief/:id" element={<DebriefPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/playbook" element={<PlaybookPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/work" element={<WorkJournalPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/history/:id" element={<TranscriptPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </Shell>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
