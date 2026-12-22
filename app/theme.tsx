import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Preference = "light" | "dark" | "system";
const key = "lumen-theme";
function valid(value: string | null | undefined): value is Preference { return value === "light" || value === "dark" || value === "system"; }

const workspacePath = /^\/(dashboard|playground|sign-in|sign-up)(\/|$)/;
export const isWorkspacePath = (path: string) => workspacePath.test(path);

// Apply the saved preference before paint, including on static routes.
export const themeBootstrap = `(()=>{let p="dark";try{const s=localStorage.getItem("${key}");if(["light","dark","system"].includes(s))p=s}catch{}const r=document.documentElement;r.dataset.preference=p;r.dataset.theme=p==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p})()`;

export function ThemeControl() {
  const [preference, setPreference] = useState<Preference>("dark");
  const [ready, setReady] = useState(false);
  const [systemDark, setSystemDark] = useState(true);
  useEffect(() => {
    const saved = document.documentElement.dataset.preference;
    if (valid(saved)) setPreference(saved);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    function update() {
      document.documentElement.dataset.preference = preference;
      setSystemDark(media.matches);
      document.documentElement.dataset.theme = preference === "system" ? (media.matches ? "dark" : "light") : preference;
    }
    // The bootstrap owns the first paint; state synchronizes on mount.
    update();
    const listener = () => { if (preference === "system") update(); };
    media.addEventListener("change", listener);
    const storage = (event: StorageEvent) => { if (event.key === key) setPreference(valid(event.newValue) ? event.newValue : "dark"); };
    window.addEventListener("storage", storage);
    return () => { media.removeEventListener("change", listener); window.removeEventListener("storage", storage); };
  }, [preference, ready]);
  function change(value: Preference) {
    setPreference(value);
    document.documentElement.dataset.preference = value;
    document.documentElement.dataset.theme = value === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : value;
    try { localStorage.setItem(key, value); } catch { /* Session choice still works when storage is blocked. */ }
  }
  const dark = preference === "dark" || (preference === "system" && systemDark);
  return <button type="button" className="theme-toggle" aria-label="Dark theme" aria-pressed={dark}
    onClick={() => change(dark ? "light" : "dark")}>
    <Sun size={15} aria-hidden="true" /><Moon size={15} aria-hidden="true" />
  </button>;
}
