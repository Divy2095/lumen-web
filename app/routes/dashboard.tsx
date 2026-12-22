import { useAuth } from "@clerk/react";
import { ArrowUpRight, FolderOpen, Layers3, PanelLeft, Plus, Settings2, KeyRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { clerkConfigured } from "../auth/provider";
import { DashboardApi, DashboardError, type DashboardProject } from "../dashboard/api";
import { ProjectKeys } from "../dashboard/keys";
import { ProjectReference } from "../dashboard/project-reference";
import { authLink, validProjectId, workspaceLink } from "../dashboard/location";
import { message, useDashboardList, useDashboardWrite } from "../dashboard/load";
import { Busy, PrimaryButton, WorkspaceCard, WorkspaceDialog, WorkspaceIntro } from "../dashboard/ui";
import { Button } from "../ui/button";
import AnimatedContent from "../ui/react-bits/AnimatedContent";
import RubberSegment from "../ui/react-bits/RubberSegment";
import { Input } from "../ui/shadcn/input";

export function meta() {
  return [{ title: "Developer dashboard | Lumen" }, { name: "robots", content: "noindex" }];
}

function SessionGate() {
  const { getToken, isLoaded, isSignedIn, userId, sessionId } = useAuth();
  const { search } = useLocation();
  if (!isLoaded) return <WorkspaceIntro title="Developer dashboard"><Busy label="Checking your session" /></WorkspaceIntro>;
  if (!isSignedIn || !userId || !sessionId) {
    const query = new URLSearchParams(search);
    const next = workspaceLink("dashboard", query.get("project"), query.get("view") === "settings");
    return <WorkspaceIntro title="Developer dashboard">
      <p>Sign in to create projects and manage your API keys.</p>
      <div className="workspace-entry-actions">
        <Link className="button workspace-link-primary" to={authLink("sign-in", next)}>Sign in</Link>
        <Link className="button button-secondary" to={authLink("sign-up", next)}>Create account</Link>
      </div>
    </WorkspaceIntro>;
  }
  return <Dashboard key={`${userId}:${sessionId}`} getToken={getToken} />;
}

function Dashboard({ getToken }: { getToken: ConstructorParameters<typeof DashboardApi>[1] }) {
  const provider = useRef(getToken);
  useEffect(() => { provider.current = getToken; }, [getToken]);
  const api = useMemo(() => new DashboardApi(import.meta.env.VITE_LUMEN_API_BASE_URL, options => provider.current(options)), []);
  const load = useCallback((signal: AbortSignal) => api.projects(signal), [api]);
  const projects = useDashboardList(load);
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const requested = query.get("project");
  const view = query.get("view") === "settings" ? "settings" : "keys";
  const [dialog, setDialog] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notice, setNotice] = useState("");
  const rows = projects.rows ?? [];
  const listed = rows.find(project => project.id === requested?.toLowerCase());
  const selected = listed ?? (!requested ? rows[0] : null);

  useEffect(() => {
    if (!requested && rows[0]) void navigate(workspaceLink("dashboard", rows[0].id, view === "settings"), { replace: true });
  }, [navigate, requested, rows, view]);

  function saved(project: DashboardProject) {
    projects.update(rows => [...rows, project]);
    setDialog(false);
    projects.refresh();
    void navigate(workspaceLink("dashboard", project.id));
  }

  const refreshAfterUncertain = (text: string) => {
    setDialog(false); projects.refresh(); setNotice(text);
  };

  if (!projects.rows && projects.loading) {
    return <WorkspaceIntro title="Developer dashboard"><Busy label="Loading projects" /></WorkspaceIntro>;
  }

  return <div className="workspace-dashboard" data-sidebar-open={sidebarOpen}>
    <aside id="project-sidebar" className="workspace-sidebar" aria-label="Projects" hidden={!sidebarOpen}>
      <div className="workspace-sidebar-heading">
        <Layers3 size={17} aria-hidden="true" /><h2>Projects</h2>
        <span className="workspace-project-count" aria-hidden="true">{rows.length}</span>
        <Button variant="ghost" className="icon-button" aria-label="Create project" onClick={() => setDialog(true)}>
          <Plus size={18} aria-hidden="true" />
        </Button>
      </div>
      <nav className="workspace-project-links" aria-label="Switch project">
        {rows.map(project => {
          const duplicate = rows.some(other => other.id !== project.id && other.name === project.name);
          return <Link key={project.id} to={workspaceLink("dashboard", project.id)}
            aria-current={selected?.id === project.id ? "page" : undefined}
            className={`workspace-project-link ${selected?.id === project.id ? "is-current" : ""}`}>
            <FolderOpen size={17} aria-hidden="true" />
            <span>{project.name}{duplicate && <code>{project.id.slice(0, 8)}</code>}</span>
          </Link>;
        })}
      </nav>
      {rows.length > 0 && <label className="workspace-project-select">
        <span className="sr-only">Switch project</span>
        <select value={selected?.id ?? ""} onChange={event => {
          const project = event.currentTarget.value;
          if (validProjectId(project)) void navigate(workspaceLink("dashboard", project));
        }}>
          {!selected && <option value="">Choose a project</option>}
          {rows.map(project => <option key={project.id} value={project.id}>
            {project.name}{rows.some(other => other.id !== project.id && other.name === project.name) ? ` (${project.id.slice(0, 8)})` : ""}
          </option>)}
        </select>
      </label>}
      <Link className="workspace-help-link workspace-sidebar-docs" to="/docs/">Documentation <ArrowUpRight size={14} aria-hidden="true" /></Link>
    </aside>

    <div className="workspace-main">
      <Button variant="ghost" className="workspace-sidebar-toggle" aria-controls="project-sidebar"
        aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(open => !open)}>
        <PanelLeft size={17} aria-hidden="true" /> {sidebarOpen ? "Hide projects" : "Show projects"}
      </Button>
      {notice && <p className="workspace-error" role="alert">{notice}</p>}
      {projects.error && <p className="workspace-error" role="alert">{projects.error} <Button onClick={projects.refresh}>Retry</Button></p>}
      {selected ? <AnimatedContent key={selected.id} trigger="mount" distance={10} duration={0.28} initialOpacity={0.72}>
        <header className="workspace-project-header">
          <div className="workspace-project-identity">
            <span className="workspace-project-mark"><FolderOpen size={23} aria-hidden="true" /></span>
            <div>
              <h1>{selected.name}</h1>
              <span className="workspace-status" data-state={selected.status === "active" ? "active" : "revoked"}>
                {selected.status === "active" ? "Active project" : "Pending deletion"}
              </span>
            </div>
          </div>
        </header>
        <div className="workspace-project-navigation">
          <RubberSegment aria-label="Project view" value={view} size="lg" radius={9}
            trackColor="var(--muted)" thumbColor="var(--accent)" activeTextColor="var(--on-accent)" textColor="var(--foreground)"
            items={[
              { value: "keys", label: "API keys", icon: <KeyRound size={15} aria-hidden="true" /> },
              { value: "settings", label: "Settings", icon: <Settings2 size={15} aria-hidden="true" /> },
            ]}
            onChange={value => void navigate(workspaceLink("dashboard", selected.id, value === "settings"))} />
        </div>
        <div className="workspace-project-content">
          {view === "settings" ? <ProjectSettings project={selected} api={api}
            onSaved={project => projects.update(rows => rows.map(row => row.id === project.id ? project : row))}
            refresh={projects.refresh} /> : <ProjectKeys project={selected} api={api} />}
          <ProjectReference project={selected} />
        </div>
      </AnimatedContent> : <>
        <h1>Developer dashboard</h1>
        {projects.rows && <WorkspaceCard><div className="workspace-project-empty">
          <FolderOpen size={28} aria-hidden="true" />
          <h2>{requested && rows.length ? "Project unavailable" : "Create your first project"}</h2>
          <p>{requested && rows.length
            ? "Choose a project you can access from the project switcher."
            : "A project keeps its API keys and media together. Create one to start using Lumen."}</p>
          {(!requested || !rows.length) && <PrimaryButton onClick={() => setDialog(true)}>
            <Plus size={17} aria-hidden="true" /> Create project
          </PrimaryButton>}
        </div></WorkspaceCard>}
      </>}
    </div>

    {dialog && <CreateProject api={api} close={() => setDialog(false)} saved={saved} uncertain={refreshAfterUncertain} />}
  </div>;
}

function CreateProject({ api, saved, close, uncertain }: {
  api: DashboardApi; saved: (project: DashboardProject) => void; close: () => void; uncertain: (text: string) => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const write = useDashboardWrite();
  return <WorkspaceDialog title="Create project" description="Give this project a name. You can rename it later." close={close} busy={write.busy}>
    <form className="workspace-form" onSubmit={event => {
      event.preventDefault();
      setError("");
      void write.run(async signal => saved(await api.createProject(name.trim(), signal)), problem => {
        if (problem instanceof DashboardError && problem.uncertain) uncertain(problem.message);
        else setError(message(problem));
      });
    }}>
      <label htmlFor="new-project-name">Project name</label>
      <Input id="new-project-name" value={name} onChange={event => setName(event.currentTarget.value)} maxLength={100} required disabled={write.busy} />
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <div className="workspace-dialog-actions">
        <Button onClick={close} disabled={write.busy}>Cancel</Button>
        <PrimaryButton disabled={!name.trim() || write.busy} type="submit">{write.busy ? "Creating…" : "Create project"}</PrimaryButton>
      </div>
    </form>
  </WorkspaceDialog>;
}

function ProjectSettings({ project, api, onSaved, refresh }: {
  project: DashboardProject; api: DashboardApi; onSaved: (value: DashboardProject) => void; refresh: () => void;
}) {
  const [name, setName] = useState(project.name);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const write = useDashboardWrite();
  const disabled = project.status !== "active" || write.busy;
  return <WorkspaceCard><section className="workspace-panel" aria-labelledby="workspace-settings-title">
    <div className="workspace-panel-heading">
      <div><h2 id="workspace-settings-title">Project settings</h2><p>Change the name shown in the dashboard and playground.</p></div>
    </div>
    <form className="workspace-form workspace-settings-form" onSubmit={event => {
      event.preventDefault();
      setError(""); setNotice("");
      void write.run(async signal => {
        const changed = await api.renameProject(project.id, name.trim(), signal);
        onSaved(changed);
        setNotice("Project renamed.");
      }, problem => {
        setError(message(problem));
        if (problem instanceof DashboardError && problem.uncertain) refresh();
      });
    }}>
      <label htmlFor="project-name">Project name</label>
      <Input id="project-name" value={name} onChange={event => setName(event.currentTarget.value)} maxLength={100} required disabled={disabled} />
      {notice && <p role="status" className="workspace-notice">{notice}</p>}
      {error && <p role="alert" className="workspace-error">{error}</p>}
      <PrimaryButton type="submit" disabled={disabled || !name.trim() || name.trim() === project.name}>{write.busy ? "Saving…" : "Save name"}</PrimaryButton>
    </form>
  </section></WorkspaceCard>;
}

export default function DashboardRoute() {
  return <div data-pagefind-ignore>
    {clerkConfigured ? <SessionGate /> : <WorkspaceIntro title="Developer dashboard">
      <p>Authentication is not configured. Set up Clerk and your local Lumen API to manage projects here.</p>
      <Link className="button workspace-link-primary" to="/docs/getting-started/running/">Read local setup</Link>
    </WorkspaceIntro>}
  </div>;
}
