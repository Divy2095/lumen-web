import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
const ClientAuth = lazy(() => import('../auth/client'));
export function meta() { return [{ title: 'Session diagnostics | Lumen' }, { name: 'robots', content: 'noindex' }]; }
class AuthBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
 state = {failed:false};
 static getDerivedStateFromError() { return {failed:true}; }
 render() { return this.state.failed ? <p role="alert">Authentication could not load. Check configuration and reload this page.</p> : this.props.children; }
}
export default function AuthPoc() {
 const [mounted,setMounted]=useState(false);
 useEffect(()=>setMounted(true),[]);
 const key=import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
 const configured=Boolean(key && /^pk_(test|live)_/.test(key));
 return <section className="home-content" data-pagefind-ignore>
  <h1>Session diagnostics</h1>
  <p>Check your current sign-in session.</p>
  {!configured ? <p>Authentication is not configured. Public pages remain available.</p> : !mounted ? <p>Authentication loads in your browser.</p> :
   <AuthBoundary><Suspense fallback={<p role="status">Loading authentication…</p>}><ClientAuth/></Suspense></AuthBoundary>}
  <p><Link to="/docs/" className="text-link">Return to documentation</Link></p>
 </section>;
}
