import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/button';
import { PlaygroundApi, safeError, validateVideo, PlaygroundError, SessionUnavailable, transcodingDisabled, type GetSessionToken, type MediaStatus, type TranscodingSelection } from './playground-api';
import { formatMetadata, pollMedia, PollingTimeout, processingSummary, ThumbnailUrl } from './playground-flow';

type Phase = 'checking' | 'registering' | 'uploading' | 'processing' | 'complete' | 'error' | 'timeout' | 'stopped';
const descriptions: Record<Phase, string> = {
  checking: 'Checking your linked Lumen project…',
  registering: 'Registering your video…',
  uploading: 'Uploading MP4 bytes. Processing has not completed yet…',
  processing: 'Checking processing status. Upload and background jobs are tracked separately…',
  complete: 'Processing completed.',
  error: 'The operation needs attention.',
  timeout: 'Status polling timed out.',
  stopped: 'Stopped waiting in this browser. Any server-side work may continue.',
};

const resultMessages = {
  processing: descriptions.processing,
  complete: 'Metadata, thumbnail and requested renditions completed.',
  skipped: 'Processing completed with skipped profiles.',
  partial: 'Processing completed with partial success. Some jobs failed, were cancelled, or were blocked.',
  failed: 'Upload or processing failed or was cancelled.',
  unavailable: 'Processing stopped with unavailable results.',
};

const resolutionLabels = {
  not_requested: 'Not requested',
  awaiting_upload: 'Waiting for upload',
  awaiting_metadata: 'Waiting for metadata',
  resolved: 'Resolved by the backend',
  blocked: 'Blocked',
  unavailable: 'Unavailable',
};

const skipExplanations = {
  SOURCE_ALREADY_WITHIN_PROFILE: 'The source already fits within this profile’s maximum dimensions.',
  SOURCE_RESOLUTION_TOO_LOW: 'The source cannot be scaled down to valid dimensions for this profile.',
};

export function PlaygroundProcessing({ file, getToken, selection = transcodingDisabled }: {
  file: File; getToken: GetSessionToken; selection?: TranscodingSelection;
}) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [project, setProject] = useState('');
  const [media, setMedia] = useState<MediaStatus | null>(null);
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const tokenProvider = useRef(getToken);
  const controller = useRef<AbortController | null>(null);
  const asset = useRef<string | null>(null);
  const thumbnailUrl = useRef(new ThumbnailUrl());
  const apiBase = import.meta.env.VITE_LUMEN_API_BASE_URL as string | undefined;
  useEffect(() => { tokenProvider.current = getToken; }, [getToken]);

  function reportError(error: unknown, registrationUnconfirmed = false) {
    if (error instanceof SessionUnavailable) {
      controller.current?.abort();
      asset.current = null;
      thumbnailUrl.current.clear();
      setMedia(null); setThumbnail(null); setProject(''); setWarning('');
    }
    setError(safeError(error) + (registrationUnconfirmed
      ? ' Registration may have succeeded without a confirmed response. Ask the operator to check before registering again.' : ''));
    setPhase(error instanceof PollingTimeout ? 'timeout' : 'error');
  }

  async function finish(api: PlaygroundApi, id: string, signal: AbortSignal) {
    signal.throwIfAborted();
    setPhase('processing');
    let thumbnailRead: Promise<void> | undefined;
    async function loadThumbnail(url: string) {
      try {
        const blob = await api.thumbnail(id, url, signal);
        signal.throwIfAborted();
        setThumbnail(thumbnailUrl.current.replace(blob, signal));
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof SessionUnavailable) reportError(error);
        else setWarning(`Thumbnail unavailable. ${safeError(error)}`);
      }
    }
    const status = await pollMedia(api, id, signal, latest => {
      setMedia(latest);
      if (!thumbnailRead && latest.thumbnail.status === 'ready' && latest.thumbnail.url) {
        thumbnailRead = loadThumbnail(latest.thumbnail.url);
      }
    }, { selection });
    await thumbnailRead;
    signal.throwIfAborted();
    if (status.thumbnail.status !== 'ready') {
      thumbnailUrl.current.clear();
      setThumbnail(null);
      setWarning('No thumbnail output was recorded. Ask the operator to check the job.');
    }
    setPhase('complete');
  }

  useEffect(() => {
    const current = new AbortController();
    controller.current = current;
    asset.current = null;
    setError(''); setWarning(''); setMedia(null); setThumbnail(null); setProject(''); setPhase('checking');
    thumbnailUrl.current.clear();
    async function process() {
      let registering = false;
      try {
        const api = new PlaygroundApi(apiBase, options => tokenProvider.current(options));
        const linked = await api.project(current.signal);
        current.signal.throwIfAborted();
        setProject(linked.name);
        const problem = validateVideo(file);
        if (problem) throw new PlaygroundError(problem);
        setPhase('registering');
        registering = true;
        const registration = await api.register(file, current.signal, selection);
        current.signal.throwIfAborted();
        asset.current = registration.id;
        setPhase('uploading');
        await api.upload(file, registration, current.signal);
        await finish(api, registration.id, current.signal);
      } catch (error) {
        if (!current.signal.aborted) reportError(error, registering && !asset.current);
      }
    }
    void process();
    return () => { current.abort(); controller.current?.abort(); thumbnailUrl.current.clear(); };
  }, [file, apiBase, selection]);

  async function checkStatus() {
    if (!asset.current) return;
    controller.current?.abort();
    const current = new AbortController(); controller.current = current;
    setWarning(''); setError('');
    try {
      await finish(new PlaygroundApi(apiBase, options => tokenProvider.current(options)), asset.current, current.signal);
    } catch (error) {
      if (!current.signal.aborted) reportError(error);
    }
  }
  const busy = ['checking', 'registering', 'uploading', 'processing'].includes(phase);
  const summary = media && processingSummary(media);
  let result = descriptions[phase];
  if (phase === 'complete' && summary) {
    result = resultMessages[summary.outcome];
    if (warning && media?.thumbnail.status === 'ready' && (summary.outcome === 'complete' || summary.outcome === 'skipped')) {
      result = 'Processing completed with partial success. The recorded thumbnail could not be displayed.';
    } else if (summary.outcome === 'complete' && !selection.enabled) {
      result = 'Metadata and thumbnail jobs completed.';
    } else if (summary.outcome === 'skipped' && summary.skipped === media?.transcoding?.requested_profiles.length) {
      result = 'Processing completed. All requested profiles were skipped.';
    }
  } else if (phase === 'processing' && media?.status === 'ready') {
    result = 'Upload received. Background processing is still being checked.';
  }
  return <div className="playground-processing">
    <p role="status" aria-live="polite" aria-atomic="true">{result}</p>
    {project && <p>Project: <strong>{project}</strong></p>}
    <p role="alert">{error}</p>
    {media && <div className="playground-results">
      <h3>Video results</h3>
      <p>Upload lifecycle: <strong>{media.status}</strong>. This is separate from job completion.</p>
      <ul aria-label="Processing jobs">
        <li>Metadata extraction: <strong>{summary?.metadata ?? 'Not recorded'}</strong></li>
        <li>Thumbnail generation: <strong>{summary?.thumbnail === 'completed' && media.thumbnail.status !== 'ready'
          ? 'Completed without recorded output' : summary?.thumbnail === 'not_found' ? 'No recorded output' : summary?.thumbnail}</strong></li>
      </ul>
      <dl className="playground-metadata">{formatMetadata(media).map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
      {thumbnail && media.thumbnail.status === 'ready' && <img className="playground-thumbnail" src={thumbnail} alt={`Generated thumbnail for ${media.original_filename}`}
        onError={() => {
          thumbnailUrl.current.clear(); setThumbnail(null);
          setWarning('Thumbnail unavailable: the returned image could not be displayed. Check status again or ask the operator to inspect the output.');
        }} />}
      {media.transcoding && <div className="playground-renditions">
        <h4>Renditions</h4>
        <p>Profile resolution: <strong>{resolutionLabels[media.transcoding.resolution]}</strong></p>
        {media.transcoding.profiles.length > 0 && <ul aria-label="Requested renditions">
          {media.transcoding.profiles.map(({ profile, outcome, job_status, skip_reason, current_output }) =>
            <li key={profile}>
              <strong>{profile}: {outcome === 'ready' ? 'Current output recorded' : outcome}</strong>
              {job_status && <p>Latest job: {job_status}</p>}
              {skip_reason && <p>{skipExplanations[skip_reason]}</p>}
              {current_output && <dl className="playground-metadata">
                <div><dt>Dimensions</dt><dd>{current_output.width !== null && current_output.height !== null
                  ? `${current_output.width} × ${current_output.height}` : 'Not available'}</dd></div>
                <div><dt>File size</dt><dd>{current_output.file_size_bytes.toLocaleString('en')} bytes</dd></div>
                {current_output.duration_seconds !== null && <div><dt>Duration</dt><dd>{current_output.duration_seconds} s</dd></div>}
                {current_output.video_codec !== null && <div><dt>Video codec</dt><dd>{current_output.video_codec}</dd></div>}
                {current_output.audio_codec !== null && <div><dt>Audio codec</dt><dd>{current_output.audio_codec}</dd></div>}
              </dl>}
            </li>)}
        </ul>}
        {media.transcoding.profiles.some(profile => profile.current_output) &&
          <p className="source-note">Recorded output metadata does not confirm the file is still readable.</p>}
      </div>}
    </div>}
    {warning && <p role="status">{warning}</p>}
    <div className="landing-actions">
      {busy && <Button onClick={() => {
        controller.current?.abort(); thumbnailUrl.current.clear(); setThumbnail(null); setPhase('stopped');
      }}>Stop waiting</Button>}
      {!busy && asset.current && <Button onClick={() => void checkStatus()}>Check status again</Button>}
    </div>
    <p className="source-note">Closing or stopping cancels browser requests, not backend jobs. Registration and single-use uploads are never retried automatically.</p>
  </div>;
}
