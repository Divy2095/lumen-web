import { useEffect, useRef, useState } from "react";
import { Check, FilePlus2, Film, Image, ListChecks, ScanLine, Upload, type LucideIcon } from "lucide-react";
import { Link } from "react-router";

const holds = [1500, 1800, 1400, 2200, 2300, 3200];
const stages = {
  register: { title: "Register", detail: "Asset and token", icon: FilePlus2, start: 0, done: 1 },
  upload: { title: "Upload", detail: "Source MP4", icon: Upload, start: 1, done: 2 },
  queue: { title: "Queue jobs", detail: "Stored source", icon: ListChecks, start: 2, done: 3 },
  thumbnail: { title: "Thumbnail", detail: "JPEG preview", icon: Image, start: 3, done: 4 },
  metadata: { title: "Metadata", detail: "Dimensions and codecs", icon: ScanLine, start: 3, done: 4 },
  renditions: { title: "Renditions", detail: "Eligible MP4s", icon: Film, start: 4, done: 5 },
};

function Step({ stage, phase }: { stage: { title: string; detail: string; icon: LucideIcon; start: number; done: number }; phase: number | null }) {
  const state = phase === null ? "static" : phase < stage.start ? "waiting" : phase < stage.done ? "running" : "complete";
  const Icon = stage.icon;
  return <li className="processing-step" data-state={state}>
    <span className="processing-step-icon" aria-hidden="true">
      <Icon size={17} />
      {state === "complete" && <span className="processing-check"><Check size={10} strokeWidth={3} /></span>}
    </span>
    <div>
      <h3>{stage.title}</h3>
      <p className={state === "running" ? "sr-only" : undefined}>{stage.detail}</p>
      {state === "running" && <span className="processing-state" aria-hidden="true">Running</span>}
    </div>
  </li>;
}

export function Architecture() {
  const graph = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const target = graph.current;
    if (!target || !window.IntersectionObserver) return;
    let visible = false;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlaying(visible && !preference.matches && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
    observer.observe(target);
    preference.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setPhase((phase + 1) % holds.length), holds[phase]);
    return () => window.clearTimeout(timer);
  }, [phase, playing]);

  const active = playing ? phase : null;
  return <section id="architecture" className="landing-section architecture-section" aria-labelledby="architecture-title">
    <div className="section-heading">
      <h2 id="architecture-title">From upload to outputs.</h2>
      <p>After Lumen saves the MP4, thumbnail generation and metadata extraction can run in parallel. Metadata tells Lumen which renditions it can create.</p>
    </div>
    <figure className="processing-figure">
      <div className="processing-graph" ref={graph} data-phase={active ?? "static"}>
        <ol className="processing-trunk" aria-label="Upload flow">
          <Step stage={stages.register} phase={active} />
          <Step stage={stages.upload} phase={active} />
          <Step stage={stages.queue} phase={active} />
        </ol>
        <div className="processing-branches" role="group" aria-label="Parallel processing branches"
          data-fed={active !== null && active >= stages.queue.done}>
          <ol aria-label="Thumbnail branch"><Step stage={stages.thumbnail} phase={active} /></ol>
          <ol className="processing-renditions" aria-label="Metadata and rendition branch">
            <Step stage={stages.metadata} phase={active} />
            <Step stage={stages.renditions} phase={active} />
          </ol>
        </div>
      </div>
      <figcaption><span>Simulated processing</span><Link to="/docs/guides/processing/#explore-the-flow">Explore processing states</Link></figcaption>
    </figure>
  </section>;
}
