import { useAuth } from '@clerk/react';
import { Link } from 'react-router';
import { useState } from 'react';
import { Button } from '../ui/button';
import { basePath } from '../../site.config';
const returnPath = `${basePath}auth-poc/`;
function SessionCheck() {
 const {isLoaded,isSignedIn,getToken,signOut}=useAuth();
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 async function checkToken() {
  setBusy(true);
  try { const token=await getToken();setStatus(token ? 'Session token available. It was not displayed, stored or sent.' : 'No active session token.'); }
  catch {setStatus('Could not retrieve a session token. Try signing in again.');}
  finally {setBusy(false);}
 }
 if(!isLoaded)return <p role="status">Loading authentication. If this persists, check the Clerk configuration and your connection.</p>;
 return <div>
  <p>{isSignedIn ? 'Signed in to Clerk.' : 'Signed out.'}</p>
  {isSignedIn ? <><Button onClick={checkToken} disabled={busy}>Check session token</Button>{' '}<Button onClick={()=>{setStatus('');void signOut({redirectUrl:returnPath}).catch(()=>setStatus('Sign out failed. Please retry.'));}}>Sign out</Button></> :
   <Link className="button button-primary" to="/sign-in/">Sign in or create account</Link>}
  <p role="status">{status}</p>
 </div>;
}
export default function ClientAuth() { return <SessionCheck/>; }
