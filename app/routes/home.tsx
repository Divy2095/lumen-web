import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { docsPath } from "../../site.config";
import AnimatedContent from "../ui/react-bits/AnimatedContent";
import { Playground } from "../product/playground";
import { ProductPreview } from "../product/preview";
import { Architecture } from "../product/architecture";
import { DeveloperIntegration } from "../product/developer-integration";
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
    <nav className="landing-section-nav" aria-label="On this page"><a href="#product-preview">Example outputs</a><a href="#capabilities">Capabilities</a><a href="#developer-experience">SDK demo</a><a href="#architecture">Processing pipeline</a><a href="#getting-started">Get started</a></nav>
    <HomeReveal><Capabilities /></HomeReveal>
    <HomeReveal><Playground /></HomeReveal>
    <HomeReveal><DeveloperIntegration /></HomeReveal>
    <HomeReveal><Architecture /></HomeReveal>
    <HomeReveal><GettingStarted /></HomeReveal>
  </div>;
}

function HomeReveal({ children }: { children: React.ReactNode }) {
  return <AnimatedContent className="home-reveal" animateOpacity={false} distance={38}
    threshold={0.17} duration={0.65}>{children}</AnimatedContent>;
}
