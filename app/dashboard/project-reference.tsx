import { ArrowUpRight, Copy, Terminal } from "lucide-react";
import { Link } from "react-router";
import { apiOrigin } from "../product/playground-api";
import { Button } from "../ui/button";
import type { DashboardProject } from "./api";
import { useCopyText } from "./ui";

function configuredOrigin() {
  try {
    return apiOrigin(import.meta.env.VITE_LUMEN_API_BASE_URL);
  } catch {
    return null;
  }
}

export function ProjectReference({ project }: { project: DashboardProject }) {
  const origin = configuredOrigin();
  const { copy, status } = useCopyText();
  return <aside className="workspace-reference" aria-labelledby="project-reference-title">
    <h2 id="project-reference-title"><Terminal size={17} aria-hidden="true" /> Project details</h2>
    <dl>
      <div>
        <dt>Project ID</dt>
        <dd>
          <code>{project.id}</code>
          <Button variant="ghost" className="icon-button" aria-label="Copy project ID" onClick={() => void copy(project.id)}>
            <Copy size={15} aria-hidden="true" />
          </Button>
        </dd>
      </div>
      <div>
        <dt>API origin</dt>
        {origin ? <dd>
          <code>{origin}</code>
          <Button variant="ghost" className="icon-button" aria-label="Copy API origin" onClick={() => void copy(origin)}>
            <Copy size={15} aria-hidden="true" />
          </Button>
        </dd> : <dd>Set the API origin in your local web configuration.</dd>}
      </div>
    </dl>
    {status && <p className="workspace-reference-status" role="status">{status}</p>}
    <Link to="/docs/api/register-media/" className="workspace-help-link">
      Media API reference <ArrowUpRight size={14} aria-hidden="true" />
    </Link>
  </aside>;
}
