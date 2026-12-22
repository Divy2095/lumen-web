import type { ComponentProps, ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, Clapperboard } from "lucide-react";
import { Link } from "react-router";
import BorderGlow from "../ui/react-bits/BorderGlow";
import LatticeLoader from "../ui/react-bits/LatticeLoader";
import SpecularButton from "../ui/react-bits/SpecularButton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/shadcn/dialog";

export function PrimaryButton(props: ComponentProps<typeof SpecularButton>) {
  return <SpecularButton radius={8} size="sm" tint="var(--workspace-action)" tintOpacity={1}
    textColor="var(--workspace-action-text)" lineColor="#ffffff" baseColor="#626262"
    glow={0.35} idleIntensity={0.12} intensity={1.15} thickness={1.4} proximity={120}
    autoAnimate={false} blur={0}
    {...props} className={`workspace-primary ${props.className ?? ""}`} />;
}

export function Busy({ label }: { label: string }) {
  return <LatticeLoader className="workspace-loader" label={label} color="var(--accent)"
    showTimer={false} glow={false} cellSize={4} gap={2} />;
}

export function WorkspaceCard({ children }: { children: ReactNode }) {
  return <BorderGlow className="workspace-glow" backgroundColor="var(--surface)" borderRadius={12}
    style={{ borderColor: "var(--border)", boxShadow: "none", transform: "none" }}
    edgeSensitivity={25} glowColor="0 0 78" glowRadius={13} glowIntensity={0.43} fillOpacity={0}
    colors={["#eeeeee", "#777777", "#bdbdbd"]}>{children}</BorderGlow>;
}

export function WorkspaceDialog({ title, description, busy = false, close, children }: {
  title: string; description: string; busy?: boolean; close: () => void; children: ReactNode;
}) {
  const previous = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  return <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
    <DialogContent className="workspace-dialog" showCloseButton={!busy}
      onCloseAutoFocus={event => {
        event.preventDefault();
        const target = previous.current;
        if (target?.isConnected) target.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>("#main")?.focus({ preventScroll: true });
      }}>
      <div className="workspace-dialog-heading">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </div>
      {children}
    </DialogContent>
  </Dialog>;
}

export function WorkspaceIntro({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return <section className="workspace-entry" aria-labelledby={titleId}>
    <div className="workspace-entry-copy">
      <Clapperboard size={24} aria-hidden="true" />
      <h1 id={titleId}>{title}</h1>
      {children}
    </div>
    <Link className="workspace-help-link" to="/docs/" aria-label="Lumen API documentation">
      API documentation <ArrowUpRight size={15} aria-hidden="true" />
    </Link>
  </section>;
}

export function useCopyText() {
  const [status, setStatus] = useState("");
  const reset = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);
  async function copy(text: string) {
    clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
    } catch {
      setStatus("Copy failed. Select the text to copy it.");
    }
    reset.current = setTimeout(() => setStatus(""), 3_000);
  }
  return { copy, status };
}
