import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { DashboardApi, type DashboardProject } from "./api";
import { message } from "./load";
import { Busy } from "./ui";
import { Button } from "../ui/button";
import type { GetSessionToken } from "../product/playground-api";

export function PlaygroundProjects({ getToken, initial, choose, children }: {
  getToken: GetSessionToken;
  initial?: string | null;
  choose?: (id: string) => void;
  children: (project: string) => ReactNode;
}) {
  const token = useRef(getToken);
  const selectorId = useId();
  useEffect(() => { token.current = getToken; }, [getToken]);
  const [projects, setProjects] = useState<DashboardProject[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const [refresh, setRefresh] = useState(0);
  const request = useCallback((signal: AbortSignal) =>
    new DashboardApi(import.meta.env.VITE_LUMEN_API_BASE_URL, options => token.current(options)).projects(signal), []);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void request(controller.signal).then(
      rows => { if (!controller.signal.aborted) setProjects(rows.filter(project => project.status === "active")); },
      problem => {
        if (controller.signal.aborted) return;
        setError(message(problem));
      },
    );
    return () => controller.abort();
  }, [refresh, request]);

  if (error) return <p className="workspace-error" role="alert">{error} <Button onClick={() => setRefresh(value => value + 1)}>Retry</Button></p>;
  if (!projects) return <Busy label="Loading projects" />;
  if (!projects.length) return <p>Create a project in the <Link to="/dashboard/">developer dashboard</Link> before uploading.</p>;
  const preset = initial && projects.some(project => project.id === initial) ? initial : "";
  const active = preset || selected || (projects.length === 1 && !initial ? projects[0].id : "");
  if (!choose && (confirmed || (projects.length === 1 && !initial))) return children(confirmed || active);
  return <>
    <div className="workspace-playground-project">
      <label htmlFor={selectorId}>Project</label>
      <select id={selectorId} value={active} onChange={event => {
        setSelected(event.currentTarget.value);
        choose?.(event.currentTarget.value);
      }}>
        <option value="">Choose a project</option>
        {projects.map(project => <option key={project.id} value={project.id}>
          {project.name}{projects.some(other => other.id !== project.id && other.name === project.name) ? ` (${project.id.slice(0, 8)})` : ""}
        </option>)}
      </select>
    </div>
    {initial && !preset && <p role="status">The project in this link is unavailable. Choose another project to continue.</p>}
    {choose ? (active ? children(active) : <p>Choose the project that should receive the upload.</p>)
      : <Button variant="primary" disabled={!active} onClick={() => setConfirmed(active)}>Continue with project</Button>}
  </>;
}
