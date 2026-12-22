import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { FileVideo, Upload } from 'lucide-react';
import { Button } from '../ui/button';
import { PrimaryButton } from '../dashboard/ui';
import { Modal } from '../ui/modal';
import { profileBoxes, profiles, profileSelectionRequired, validateVideo, type Profile, type TranscodingSelection } from './playground-api';
const Authentication=lazy(()=>import('./playground-auth'));
class AuthError extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<p role="alert">Authentication is unavailable. Close this dialog and try again.</p>:this.props.children;}
}
function VideoSelection({file, onChange}:{file:File|null; onChange:(file:File|null)=>void}){
 const [error,setError]=useState('');const [drag,setDrag]=useState(false);const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{function prevent(event:DragEvent){if(event.dataTransfer?.types.includes('Files'))event.preventDefault();}window.addEventListener('dragover',prevent);window.addEventListener('drop',prevent);return()=>{window.removeEventListener('dragover',prevent);window.removeEventListener('drop',prevent);};},[]);
 function select(files:File[]){
  const next=files[0];let message='';
  if(files.length!==1)message='Choose one MP4 video at a time.';
  else message=validateVideo(next);
  setError(message);if(!message)onChange(next);
 }
 return <div className="video-selection" data-dragging={drag} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDrag(false);}} onDrop={e=>{e.preventDefault();setDrag(false);select(Array.from(e.dataTransfer.files));}}>
  <div className="video-selection-row">
   {file ? <FileVideo size={22} aria-hidden="true" /> : <Upload size={22} aria-hidden="true" />}
   <div className="video-selection-copy">
    <p role="status" className="selected-video">{file && <>{file.name} · {file.size<1024*1024?`${Math.max(1,Math.ceil(file.size/1024))} KiB`:`${(file.size/1024/1024).toFixed(1)} MiB`}</>}</p>
    <p id="video-help">{file ? 'Drop another MP4 here to replace it.' : 'Drop an MP4 here. Maximum 25 MiB.'}</p>
   </div>
   <input ref={input} hidden type="file" accept="video/mp4,.mp4" aria-label="MP4 file" onChange={event=>{
    const files=Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value='';
    if(files.length)select(files);
   }}/>
   <Button aria-describedby="video-help" onClick={()=>{
    if(!file){input.current?.click();return;}
    setError('');onChange(null);
   }}>{file ? 'Remove video' : 'Choose video'}</Button>
  </div>
  <p id="video-error" role="alert">{error}</p>
 </div>;
}
export function Playground({ projectId }: { projectId?: string } = {}){
 const [file, setFile] = useState<File | null>(null);
 const [selected, setSelected] = useState<Profile[]>(() => [...profiles]);
 const [confirmed, setConfirmed] = useState<{ file: File; selection: Extract<TranscodingSelection, { enabled: true }> } | null>(null);
 const needsProfiles = selected.length === 0;
 const close = () => setConfirmed(null);
 const key=import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();const configured=Boolean(key&&/^pk_(test|live)_/.test(key));
 return <section className="landing-section playground-section" id="playground" aria-labelledby="playground-title">
   <div className="section-heading"><div><h2 id="playground-title">Start with your video.</h2></div><p>Sign in to process an MP4 and see its metadata, thumbnail, and available renditions.</p></div>
   <VideoSelection file={file} onChange={next => { close(); setFile(next); }} />
   {file && <>
   <details className="playground-options">
    <summary>Rendition settings</summary>
    <fieldset aria-describedby="profile-help process-help">
     <legend>Transcoding profiles</legend>
     <p id="profile-help">Profiles set maximum dimensions. Lumen checks which sizes can be made from your video without upscaling.</p>
     {profiles.map(profile => <label key={profile}>
      <input type="checkbox" checked={selected.includes(profile)} onChange={event => {
       const checked = event.currentTarget.checked;
       setSelected(previous => checked ? [...previous, profile] : previous.filter(value => value !== profile));
      }} />
      {profile} (max {profileBoxes[profile]})
     </label>)}
    </fieldset>
   </details>
   <div className="playground-next">
    <PrimaryButton disabled={needsProfiles} aria-describedby="process-help" onClick={() => {
     if (!needsProfiles) setConfirmed({ file, selection: { enabled: true, profiles: profiles.filter(profile => selected.includes(profile)) } });
    }}>Process video</PrimaryButton>
    <p id="process-help" role="status">{needsProfiles ? profileSelectionRequired : ''}</p>
   </div>
   </>}
   <Modal open={confirmed !== null} onClose={close} title="Ready to process your video?" className="playground-modal"><div className="playground-dialog-body">
    {confirmed && <>
     <p>Selected profiles: {confirmed.selection.profiles.join(', ')}</p>
     {configured ? <AuthError><Suspense fallback={<p role="status">Loading authentication…</p>}><Authentication {...confirmed} projectId={projectId} /></Suspense></AuthError>
      : <><p>Authentication is unavailable because Clerk is not configured for this preview.</p><p>You can keep selecting files locally. No upload or processing will occur.</p></>}
    </>}
    <Button onClick={close}>Not now</Button></div></Modal>
 </section>;
}
