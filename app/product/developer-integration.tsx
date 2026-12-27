import { useState } from "react";
import { Link } from "react-router";
import { CodeBlock } from "../components";
import { WorkspaceCard } from "../dashboard/ui";
import RubberSegment from "../ui/react-bits/RubberSegment";
import JavaScript from "./integration-js.mdx";
import TypeScript from "./integration-ts.mdx";

const languages = ["JavaScript", "TypeScript"];
const components = { pre: CodeBlock };

export function DeveloperIntegration() {
  const [selection, setSelection] = useState({ language: "JavaScript", changed: false });
  const Example = selection.language === "JavaScript" ? JavaScript : TypeScript;
  return <section className="landing-section developer-section" id="developer-experience" aria-labelledby="developer-title">
    <div className="section-heading">
      <h2 id="developer-title">Process a video from your app.</h2>
      <p>Register an MP4, stream the upload, and wait for a thumbnail with the Lumen Node.js SDK.</p>
    </div>
    <WorkspaceCard>
      <div className="api-workflow-card integration-card">
        <div className="integration-header">
          <RubberSegment items={languages} value={selection.language} aria-label="Example language"
            onChange={language => setSelection({ language, changed: true })} draggable={false}
            trackColor="var(--muted)" thumbColor="var(--accent)" textColor="var(--foreground)" activeTextColor="var(--on-accent)" />
          <span>Node.js SDK</span>
        </div>
        <div className="integration-snippet" key={selection.language} data-changed={selection.changed}>
          <Example components={components} />
        </div>
      </div>
    </WorkspaceCard>
    <p className="source-note"><Link to="/docs/getting-started/installation/">Open the Node.js quickstart</Link></p>
  </section>;
}
