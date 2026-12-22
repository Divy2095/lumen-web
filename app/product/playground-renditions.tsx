import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../ui/button';
import { maxRenditionBytes, safeError, SessionUnavailable, type MediaStatus, type Profile, type RenditionOutput } from './playground-api';

type ReadRendition = (profile: Profile, output: RenditionOutput, signal: AbortSignal) => Promise<Blob>;

export function RenditionActions({ media, read, onSessionLost }: {
  media: MediaStatus; read: ReadRendition; onSessionLost: (error: SessionUnavailable) => void;
}) {
  const [requested, setRequested] = useState<Profile>();
  const choices = (media.transcoding?.profiles ?? []).flatMap(({ profile, current_output }) =>
    current_output ? [{ profile, output: current_output }] : []);
  const chosen = choices.find(choice => choice.profile === requested) ?? choices[0];
  const selectId = useId();
  if (!chosen) return null;
  return <div className="playground-rendition-actions">
    <p>The first action loads the complete MP4, up to 50 MiB. Preview and download can reuse it until you clear it or switch profiles. Preview does not autoplay.</p>
    <label htmlFor={selectId}>Rendition to preview or download</label>
    <select id={selectId} value={chosen.profile} onChange={event => setRequested(choices.find(
      choice => choice.profile === event.currentTarget.value)?.profile)}>
      {choices.map(({ profile }) => <option key={profile} value={profile}>{profile}</option>)}
    </select>
    <RenditionTransfer key={`${media.id}:${chosen.profile}:${chosen.output.version}:${chosen.output.file_size_bytes}`}
      {...chosen} read={read} onSessionLost={onSessionLost} />
  </div>;
}

function RenditionTransfer({ profile, output, read, onSessionLost }: {
  profile: Profile; output: RenditionOutput; read: ReadRendition; onSessionLost: (error: SessionUnavailable) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);
  const previewButton = useRef<HTMLButtonElement>(null);

  function release() {
    request.current?.abort();
    request.current = null;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  }

  useLayoutEffect(() => release, []);

  async function retrieve(action: 'preview' | 'download') {
    if (request.current) return;
    const current = new AbortController();
    request.current = current;
    setLoading(true); setError(''); setMessage('');
    try {
      if (!objectUrl.current) {
        const blob = await read(profile, output, current.signal);
        current.signal.throwIfAborted();
        objectUrl.current = URL.createObjectURL(blob);
      }
      if (action === 'preview') setPreview(objectUrl.current);
      else {
        const link = document.createElement('a');
        link.href = objectUrl.current;
        link.download = `lumen-${profile}.mp4`;
        document.body.append(link);
        link.click();
        link.remove();
        setMessage('Download handed to your browser.');
      }
    } catch (failure) {
      if (current.signal.aborted) return;
      if (failure instanceof SessionUnavailable) onSessionLost(failure);
      else setError(safeError(failure));
    } finally {
      if (request.current === current) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  function clear() {
    release();
    setLoading(false); setPreview(null); setMessage(''); setError('');
    previewButton.current?.focus();
  }

  if (output.file_size_bytes > maxRenditionBytes) {
    return <p>Preview and download are limited to renditions of 50 MiB or less.</p>;
  }
  return <>
    <div className="landing-actions">
      <Button ref={previewButton} aria-disabled={loading || Boolean(preview)}
        onClick={() => { if (!preview) void retrieve('preview'); }}>Load {profile} preview</Button>
      <Button aria-disabled={loading} onClick={() => void retrieve('download')}>Download {profile} MP4</Button>
      {(loading || objectUrl.current) && <Button onClick={clear}>{loading ? 'Cancel retrieval' : 'Clear loaded video'}</Button>}
    </div>
    <p role="status">{loading ? `Retrieving ${profile} MP4…` : message}</p>
    {error && <p role="alert">{error}</p>}
    {preview && <video className="playground-video" src={preview} controls playsInline preload="metadata"
      aria-label={`${profile} rendition preview`} onError={() => {
        setPreview(null);
        setError('This browser could not play the rendition. You can still download the retrieved MP4.');
      }} />}
  </>;
}

export function OutputComparison({ media }: { media: MediaStatus }) {
  const rows = [
    { label: 'Source', ...media.technical, file_size_bytes: media.file_size_bytes },
    ...(media.transcoding?.profiles ?? []).flatMap(({ profile, current_output }) =>
      current_output ? [{ label: profile, ...current_output }] : []),
  ];
  if (rows.length < 2) return null;
  return <div className="playground-comparison" tabIndex={0} role="region" aria-label="Source and rendition comparison">
    <table>
      <caption>Recorded source and rendition comparison</caption>
      <thead><tr>
        <th scope="col">Output</th><th scope="col">Dimensions</th><th scope="col">File size</th>
        <th scope="col">Duration</th><th scope="col">Video codec</th><th scope="col">Audio codec</th>
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.label}>
        <th scope="row">{row.label}</th>
        <td>{row.width !== null && row.height !== null ? `${row.width} × ${row.height}` : 'Not available'}</td>
        <td>{row.file_size_bytes.toLocaleString('en')} bytes</td>
        <td>{row.duration_seconds === null ? 'Not available' : `${row.duration_seconds} s`}</td>
        <td>{row.video_codec ?? 'Not available'}</td>
        <td>{row.audio_codec ?? 'Not available'}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
