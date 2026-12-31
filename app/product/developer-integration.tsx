import { useState } from "react";
import { Link } from "react-router";
import { githubUrl } from "../../site.config";
import { CodeBlock } from "../components";
import { WorkspaceCard } from "../dashboard/ui";
import RubberSegment from "../ui/react-bits/RubberSegment";
import JavaScript from "./integration-js.mdx";
import Python from "./integration-py.mdx";
import TypeScript from "./integration-ts.mdx";

const languages = ["JavaScript", "TypeScript", "Python"] as const;
type Language = (typeof languages)[number];
const examples: Record<Language, typeof JavaScript> = { JavaScript, TypeScript, Python };
const components = { pre: CodeBlock };

export function DeveloperIntegration() {
  const [selection, setSelection] = useState<{ language: Language; changed: "none" | "diff" | "all" }>({
    language: "JavaScript",
    changed: "none",
  });
  const Example = examples[selection.language];
  const isPython = selection.language === "Python";
  return <section className="landing-section developer-section" id="developer-experience" aria-labelledby="developer-title">
    <div className="section-heading">
      <h2 id="developer-title">Process a video from your app.</h2>
      <p>Register an MP4, stream the upload, and wait for a thumbnail with the Lumen Node.js or Python SDK.</p>
    </div>
    <WorkspaceCard>
      <div className="api-workflow-card integration-card">
        <div className="integration-header">
          <RubberSegment items={[...languages]} value={selection.language} aria-label="Example language"
            onChange={value => {
              const language = value as Language;
              setSelection(previous => ({
                language,
                changed: previous.language === "Python" || language === "Python" ? "all" : "diff",
              }));
            }} draggable={false}
            trackColor="var(--muted)" thumbColor="var(--accent)" textColor="var(--foreground)" activeTextColor="var(--on-accent)" />
          <span>{isPython ? "Python SDK" : "Node.js SDK"}</span>
        </div>
        <div className="integration-snippet" key={selection.language} data-changed={selection.changed}>
          <Example components={components} />
        </div>
      </div>
    </WorkspaceCard>
    {isPython ? (
      <p className="source-note">
        Requires Python 3.11+ with zero third-party dependencies. Run from a Lumen checkout with{" "}
        <code>PYTHONPATH=sdk/python/src</code> or inspect{" "}
        <a href={`${githubUrl}/tree/main/sdk/python`}>sdk/python on GitHub</a>.{" "}
        <Link to="/docs/getting-started/installation/">Open the Node.js quickstart</Link>
      </p>
    ) : (
      <p className="source-note"><Link to="/docs/getting-started/installation/">Open the Node.js quickstart</Link></p>
    )}
  </section>;
}
