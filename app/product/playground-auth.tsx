import { useAuth, useClerk } from '@clerk/react';
import { useEffect, useState } from 'react';
import { Button } from '../ui/button';
import { basePath } from '../../site.config';
import { PlaygroundProcessing } from './playground-processing';
import type { TranscodingSelection } from './playground-api';
const returnPath=`${basePath}#playground`;
export default function PlaygroundAuth({file, selection}: { file: File; selection: TranscodingSelection }){
 const {isLoaded,isSignedIn,getToken,userId,sessionId}=useAuth();const clerk=useClerk();const [error,setError]=useState('');
 const session = isLoaded && isSignedIn && userId && sessionId ? `${userId}:${sessionId}` : null;
 const [confirmedSession, setConfirmedSession] = useState<string | null>(null);
 useEffect(() => {
  if (confirmedSession === null && session) setConfirmedSession(session);
  else if (confirmedSession && confirmedSession !== session) setConfirmedSession('');
 }, [confirmedSession, session]);
 if (confirmedSession !== null && (!confirmedSession || confirmedSession !== session)) {
  return <p role="alert">Your Clerk session changed. This browser stopped waiting. Check the previous upload with the operator before starting another.</p>;
 }
 if(!isLoaded)return <p role="status">Checking sign-in status. If this persists, check your connection and try again.</p>;
 if(isSignedIn)return session && confirmedSession === session
  ? <PlaygroundProcessing file={file} selection={selection} getToken={getToken}/>
  : <p role="status">Checking sign-in status…</p>;
 async function authenticate(signUp:boolean){try{if(signUp)await clerk.redirectToSignUp({signUpForceRedirectUrl:returnPath,signInForceRedirectUrl:returnPath});else await clerk.redirectToSignIn({signUpForceRedirectUrl:returnPath,signInForceRedirectUrl:returnPath});}catch{setError('Authentication could not start. Please try again.');}}
 return <><p>Sign in or create an account to send this video to the configured Lumen API for processing.</p><p>You will need to select your file again after authentication. Nothing is uploaded while you are signed out.</p><div className="landing-actions"><Button variant="primary" onClick={()=>void authenticate(true)}>Create free account</Button><Button onClick={()=>void authenticate(false)}>Sign in</Button></div><p role="alert">{error}</p></>;
}
