import { useAuth } from "@clerk/react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { clerkConfigured } from "../auth/provider";
import { authLink, workspaceLink } from "../dashboard/location";
import { PlaygroundProjects } from "../dashboard/playground-projects";
import { Busy, WorkspaceIntro } from "../dashboard/ui";
import { Playground } from "../product/playground";
import "../product/landing.css";

export function meta() {
  return [{ title: "Project playground | Lumen" }, { name: "robots", content: "noindex" }];
}

function SignedPlayground() {
  const { getToken, isLoaded, isSignedIn, sessionId } = useAuth();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const selected = query.get("project");
  if (!isLoaded) return <Busy label="Checking your session" />;
  if (!isSignedIn || !sessionId) {
    const next = workspaceLink("playground", selected);
    return <div className="workspace-entry-actions">
      <Link className="button workspace-link-primary" to={authLink("sign-in", next)}>Sign in</Link>
      <Link className="button button-secondary" to={authLink("sign-up", next)}>Create account</Link>
    </div>;
  }
  return <PlaygroundProjects key={sessionId} initial={selected} getToken={getToken}
    choose={project => void navigate(workspaceLink("playground", project))}>
    {project => <Playground key={project} projectId={project} />}
  </PlaygroundProjects>;
}

export default function PlaygroundRoute() {
  return <div className="workspace-playground" data-pagefind-ignore>
    <WorkspaceIntro title="Project playground">
      <p>Upload an MP4 to your project and follow its processing results.</p>
      {clerkConfigured ? <SignedPlayground /> : <p>Set up Clerk and your local Lumen API to use the playground.</p>}
    </WorkspaceIntro>
  </div>;
}
