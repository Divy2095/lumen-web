import { useAuth } from '@clerk/react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { authLink } from '../dashboard/location';
import { PlaygroundProcessing } from './playground-processing';
import { PlaygroundProjects } from '../dashboard/playground-projects';
import type { TranscodingSelection } from './playground-api';
export default function PlaygroundAuth({file, selection, projectId}: { file: File; selection: TranscodingSelection; projectId?: string }){
 const {isLoaded,isSignedIn,getToken,userId,sessionId}=useAuth();
 const session = isLoaded && isSignedIn && userId && sessionId ? `${userId}:${sessionId}` : null;
 const [confirmedSession, setConfirmedSession] = useState<string | null>(null);
 const [needsProject, setNeedsProject] = useState(false);
 const chooseProject = useCallback(() => setNeedsProject(true), []);
 useEffect(() => {
  if (confirmedSession === null && session) setConfirmedSession(session);
  else if (confirmedSession && confirmedSession !== session) setConfirmedSession('');
 }, [confirmedSession, session]);
 if (confirmedSession !== null && (!confirmedSession || confirmedSession !== session)) {
  return <p role="alert">Your Clerk session changed. This browser stopped waiting. Check the previous upload with the operator before starting another.</p>;
 }
 if(!isLoaded)return <p role="status">Checking sign-in status. If this persists, check your connection and try again.</p>;
 if(isSignedIn)return session && confirmedSession === session
  ? !projectId && needsProject
    ? <PlaygroundProjects getToken={getToken}>{id =>
      <PlaygroundProcessing file={file} selection={selection} getToken={getToken} projectId={id} />
    }</PlaygroundProjects>
    : <PlaygroundProcessing file={file} selection={selection} getToken={getToken}
        projectId={projectId} chooseProject={projectId ? undefined : chooseProject} />
  : <p role="status">Checking sign-in status…</p>;
 return <><p>Sign in to process your video. Select the file again when you return.</p><div className="landing-actions">
  <Link className="button button-primary" to={authLink("sign-in", "/#playground")}>Sign in</Link>
  <Link className="button button-secondary" to={authLink("sign-up", "/#playground")}>Create account</Link>
 </div></>;
}
