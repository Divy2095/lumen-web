import { AuthProvider } from "./auth/provider";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import sansUrl from "@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2?url";
import { Search } from "./search";
import { Header, Footer } from "./site-shell";
import { isWorkspacePath, themeBootstrap } from "./theme";
import "./styles.css";
import "./dashboard/workspace.css";

export function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" data-theme="dark" suppressHydrationWarning><head>
    <meta charSet="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
    <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
    <link rel="preload" href={sansUrl} as="font" type="font/woff2" crossOrigin="anonymous" />
    <Meta /><Links />
  </head><body>{children}<ScrollRestoration /><Scripts /></body></html>;
}

export default function App(){return <AuthProvider><Site/></AuthProvider>;}

function Site() {
  const { pathname } = useLocation();
  const workspace = isWorkspacePath(pathname);
  const authentication = /^\/(sign-in|sign-up)(\/|$)/.test(pathname);
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    if (previous.current !== pathname) main.current?.focus({ preventScroll: true });
    previous.current = pathname;
    document.documentElement.dataset.hydrated = "true";
  }, [pathname]);
  useEffect(() => {
    if (authentication) return;
    function shortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !event.altKey &&
          !target.closest("input, textarea, select, [contenteditable=true]") &&
          !document.querySelector('dialog[open], [role="dialog"][data-state="open"]')) {
        event.preventDefault(); setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [authentication]);
  const content = <>
    <a href="#main" className="skip-link">Skip to content</a>
    {!authentication && <Header onSearch={() => setSearchOpen(true)} />}
    <main id="main" tabIndex={-1} ref={main}><Outlet /></main>
    {!workspace && <Footer />}
    {!authentication && <Search open={searchOpen} onClose={() => setSearchOpen(false)} />}
  </>;
  return workspace ? <div className="workspace-scope">{content}</div> : content;
}

export function ErrorBoundary({ error }: { error: unknown }) {
  return <main className="home-content"><h1>{isRouteErrorResponse(error) && error.status === 404 ? "Page not found" : "Page could not load"}</h1>
    <Link to="/" className="text-link">Return to Lumen home</Link></main>;
}
