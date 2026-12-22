import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { docsPath } from "../../site.config";
import AnimatedContent from "../ui/react-bits/AnimatedContent";
import { WorkspaceCard } from "../dashboard/ui";
import { CodeBlock } from "../components";
import { Playground } from "../product/playground";
import { ProductPreview } from "../product/preview";
import { Architecture } from "../product/architecture";
import ApiExample from "../product/api-example.mdx";
import "../product/landing.css";
import "../product/contact-sheet.css";

export function meta() {
  return [
    { title: "Lumen — Video processing, through an API." },
    { name: "description", content: "Process video through an API. Upload MP4s, extract metadata, generate thumbnails, and create smaller renditions." },
  ];
}

function Capabilities() {
  return <section className="landing-section capabilities-section" id="capabilities" aria-labelledby="capabilities-title">
    <div className="section-heading"><div><h2 id="capabilities-title">The essential work,<br />behind one API.</h2></div><p>Project credentials authorize registration. A separate upload token authorizes the transfer.</p></div>
    <div className="capability-row"><h3>Register the video</h3><div><p>Register media with a project API key. Receive an asset-specific, single-use upload token that is separate from your project credentials.</p></div></div>
    <div className="capability-row"><h3>Upload the MP4</h3><div><p>Stream MP4 bytes with a matching declared size. Validate the upload and store the source file before scheduling processing work.</p></div></div>
    <div className="capability-row"><h3>Retrieve outputs</h3><div><p>BullMQ dispatches background jobs. FFprobe extracts metadata for internal persistence; FFmpeg generates a JPEG thumbnail for authenticated retrieval.</p></div></div>
    <p className="capability-footnote">Workers can also create smaller MP4s. See <Link to="/docs/api/get-rendition/">rendition downloads</Link> for supported profiles and output states.</p>
  </section>;
}

function DeveloperExperience() {
  return <section className="landing-section developer-section" id="developer-experience" aria-labelledby="developer-title">
    <div className="section-heading"><div><h2 id="developer-title">Two steps.<br />Two different credentials.</h2></div><p>First, your application registers the upload. Then the file is sent using its own upload token. Your project key stays on your server.</p></div>
    <WorkspaceCard><div className="api-workflow-card"><ApiExample components={{ pre: CodeBlock }} /></div></WorkspaceCard>
    <p className="source-note">These examples use placeholders. Follow the <Link to="/docs/getting-started/first-upload/">first upload walkthrough</Link> to run the requests against your local API.</p>
  </section>;
}

function GettingStarted() {
  return <section className="landing-section getting-started-section" id="getting-started" aria-labelledby="getting-started-title">
    <div><h2 id="getting-started-title">Send your first video.</h2><p>Set up the API, create a project, and send your first MP4.</p>
      <div className="landing-actions"><Link to={docsPath} className="button button-primary">Open documentation<ArrowRight size={16} aria-hidden="true" /></Link>
        <Link to="/dashboard/" className="button button-secondary">Open dashboard</Link></div>
    </div>
  </section>;
}

export default function Home() {
  return <div className="landing-page contact-landing">
    <section className="contact-hero" aria-labelledby="hero-title">
      <div className="contact-intro">
        <h1 id="hero-title">Video processing through an API.</h1>
        <p>Upload an MP4. Extract metadata, generate a thumbnail, and request smaller MP4 renditions.</p>
        <div className="landing-actions">
          <Link to={docsPath} className="button button-primary">Read the docs</Link>
          <a href="#playground" className="button button-secondary">Open the playground</a>
        </div>
      </div>
      <ProductPreview />
    </section>
    <nav className="landing-section-nav" aria-label="On this page"><a href="#product-preview">Example outputs</a><a href="#capabilities">Capabilities</a><a href="#developer-experience">API workflow</a><a href="#architecture">Architecture</a><a href="#getting-started">Get started</a></nav>
    <HomeReveal><Capabilities /></HomeReveal>
    <HomeReveal><Playground /></HomeReveal>
    <HomeReveal><DeveloperExperience /></HomeReveal>
    <HomeReveal><Architecture /></HomeReveal>
    <HomeReveal><GettingStarted /></HomeReveal>
  </div>;
}

function HomeReveal({ children }: { children: React.ReactNode }) {
  return <AnimatedContent className="home-reveal" animateOpacity={false} distance={38}
    threshold={0.17} duration={0.65}>{children}</AnimatedContent>;
}
