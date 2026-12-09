import { PlaygroundError, type MediaStatus, type PlaygroundApi, type TranscodingSelection } from './playground-api.ts';

export class PollingTimeout extends PlaygroundError {}

const activeJob = (state: string | null | undefined) => state === 'queued' || state === 'processing';
const failedJob = (state: string | null | undefined) => state === 'failed' || state === 'cancelled' || state === 'blocked';

export function processingSummary(status: MediaStatus) {
  const metadata = status.processing.findLast(job => job.operation === 'extract_metadata')?.status;
  const thumbnailJob = status.processing.findLast(job => job.operation === 'generate_thumbnail')?.status;
  const thumbnail = status.thumbnail.status === 'not_found' ? thumbnailJob ?? 'not_found' : status.thumbnail.status;
  const transcode = status.transcoding;
  const renditions = transcode?.profiles ?? [];
  const uploadFailed = status.status === 'failed' || status.status === 'deleting' || status.status === 'deleted';
  const active = !uploadFailed && (status.status === 'uploading' || activeJob(metadata) || activeJob(thumbnailJob) || activeJob(thumbnail) ||
    transcode?.resolution === 'awaiting_upload' || transcode?.resolution === 'awaiting_metadata' ||
    renditions.some(profile => profile.outcome === 'pending' || activeJob(profile.job_status)) ||
    (!transcode && (!metadata || thumbnail === 'not_found')));

  const hasResult = metadata === 'completed' || status.thumbnail.status === 'ready' ||
    renditions.some(profile => profile.current_output !== null);
  const failed = uploadFailed || failedJob(metadata) || failedJob(thumbnail) ||
    transcode?.resolution === 'blocked' ||
    renditions.some(profile => failedJob(profile.outcome) || failedJob(profile.job_status));
  const unavailable = !metadata || status.thumbnail.status !== 'ready' ||
    transcode?.resolution === 'unavailable' || renditions.some(profile => profile.outcome === 'unavailable');
  const skipped = renditions.filter(profile => profile.outcome === 'skipped').length;

  let outcome: 'processing' | 'complete' | 'skipped' | 'partial' | 'failed' | 'unavailable';
  if (active) outcome = 'processing';
  else if (failed) outcome = hasResult ? 'partial' : 'failed';
  else if (unavailable) outcome = 'unavailable';
  else if (skipped) outcome = 'skipped';
  else outcome = 'complete';
  return { metadata, thumbnail, outcome, skipped };
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const finish = () => { signal.removeEventListener('abort', abort); resolve(); };
    const timer = setTimeout(finish, ms);
    const abort = () => { clearTimeout(timer); reject(new DOMException('Stopped', 'AbortError')); };
    signal.addEventListener('abort', abort, { once: true });
  });
}

export async function pollMedia(api: Pick<PlaygroundApi, 'status'>, id: string, signal: AbortSignal,
  onStatus: (status: MediaStatus) => void,
  options: { intervalMs?: number; timeoutMs?: number; selection?: TranscodingSelection } = {}): Promise<MediaStatus> {
  const deadline = Date.now() + (options.timeoutMs ?? 180_000);
  // This also aborts an in-flight request when the polling deadline expires.
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(options.timeoutMs ?? 180_000)]);
  let failures = 0;
  try {
    do {
      bounded.throwIfAborted();
      let status: MediaStatus;
      try { status = await api.status(id, bounded, options.selection); failures = 0; }
      catch (error) {
        if (!(error instanceof PlaygroundError) || !error.retryable || ++failures > 3) throw error;
        await pause(options.intervalMs ?? 2000, bounded);
        continue;
      }
      bounded.throwIfAborted();
      onStatus(status);
      bounded.throwIfAborted();
      if (processingSummary(status).outcome !== 'processing') return status;
      await pause(options.intervalMs ?? 2000, bounded);
    } while (Date.now() < deadline);
  } catch (error) {
    signal.throwIfAborted();
    if (!bounded.aborted) throw error;
  }
  throw new PollingTimeout('Processing has not been confirmed within three minutes. The backend may still be working. Check status again; do not upload again.');
}

export class ThumbnailUrl {
  private url: string | null = null;
  replace(blob: Blob, signal: AbortSignal): string {
    signal.throwIfAborted();
    this.clear();
    this.url = URL.createObjectURL(blob);
    return this.url;
  }
  clear() { if (this.url) URL.revokeObjectURL(this.url); this.url = null; }
}

export function formatMetadata(status: MediaStatus): { label: string; value: string }[] {
  const t = status.technical;
  const number = (value: number | null, unit: string) => value === null ? 'Not available' : `${new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(value)} ${unit}`;
  return [
    { label: 'Duration', value: number(t.duration_seconds, 's') },
    { label: 'Resolution', value: t.width && t.height ? `${t.width} × ${t.height}` : 'Not available' },
    { label: 'Video codec', value: t.video_codec ?? 'Not available' },
    { label: 'Audio codec', value: t.audio_codec ?? 'Not available' },
    { label: 'Bitrate', value: number(t.bitrate === null ? null : t.bitrate / 1000, 'kb/s') },
    { label: 'Frame rate', value: number(t.frame_rate, 'fps') },
    { label: 'File size', value: number(status.file_size_bytes / (1024 * 1024), 'MiB') },
  ];
}
