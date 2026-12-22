import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { authDestination } from "../dashboard/location";
import { Busy } from "../dashboard/ui";
import { clerkConfigured } from "./provider";

const EmbeddedAuth = lazy(() => import("./embedded"));
const PixelTrail = lazy(() => import("../ui/react-bits/PixelTrail"));

export function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const { search } = useLocation();
  const [showTrail, setShowTrail] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
    const update = () => setShowTrail(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  const signingIn = mode === "sign-in";
  return <div className="workspace-auth" data-pagefind-ignore>
    <div className="auth-entry">
      <Link className="wordmark" to="/" aria-label="Lumen home">Lumen<span className="wordmark-dot" aria-hidden="true">.</span></Link>
      <div className="auth-entry-body">
        <h1>{signingIn ? "Welcome back." : "Start with Lumen."}</h1>
        <p>{signingIn ? "Sign in to manage your projects." : "Create an account to start your first project."}</p>
        {clerkConfigured ? <Suspense fallback={<Busy label="Loading authentication" />}>
          <div className="auth-form"><EmbeddedAuth mode={mode} destination={authDestination(search)} /></div>
        </Suspense> : <p>Authentication is not configured. Public pages remain available.</p>}
      </div>
      <Link className="workspace-help-link" to="/#playground">Back to the playground</Link>
    </div>
    <div className="auth-illustration" aria-hidden="true">
      {showTrail && <Suspense fallback={null}>
        <PixelTrail gridSize={140} trailSize={0.072} maxAge={280} color="#777777"
          trailColor="#eeeeee" gap={0.32} gooeyFilter={false} decay="dither" />
      </Suspense>}
    </div>
  </div>;
}
