import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlaygroundApi, PlaygroundError, SessionUnavailable, apiOrigin, assetUrl, safeError, validateVideo, maxVideoBytes, maxRenditionBytes, type MediaStatus } from '../app/product/playground-api.ts';
import { pollMedia, PollingTimeout, processingSummary, ThumbnailUrl, formatMetadata } from '../app/product/playground-flow.ts';

const origin = 'http://127.0.0.1:3000';
const id = '01900000-0000-7000-8000-000000000001';
const signal = () => new AbortController().signal;
const file = () => new File(['actual file bytes'], 'clip.mp4', { type: 'video/mp4' });
const data = (): MediaStatus => ({
  id, status: 'ready', original_filename: 'clip.mp4', file_size_bytes: 1048576, uploaded_bytes: 1048576,
  technical: { duration_seconds: 1.25, width: 640, height: 360, video_codec: 'h264', audio_codec: null, bitrate: 500000, frame_rate: 29.97 },
  thumbnail: { status: 'ready', url: `/v1/browser/media/${id}/thumbnail` },
  processing: [{ operation: 'extract_metadata', status: 'completed' }, { operation: 'generate_thumbnail', status: 'completed' }],
});
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const registration = () => ({ id, upload_url: `/v1/media/${id}/upload`, upload_token: 'test-upload-capability',
  upload_expires_at: new Date(Date.now() + 60000).toISOString() });
const selection = { enabled: true, profiles: ['360p', '480p'] } as const;
type Transcoding = NonNullable<MediaStatus['transcoding']>;
type Rendition = Transcoding['profiles'][number];
const transcoding = (): Transcoding => ({
  mode: 'client_selected', requested_profiles: [...selection.profiles], resolution: 'resolved',
  profiles: selection.profiles.map(profile => ({
    profile, outcome: 'ready', job_status: 'completed', skip_reason: null,
    current_output: {
      url: `/v1/browser/media/${id}/renditions/${profile}`, mime_type: 'video/mp4',
      width: null, height: 360, file_size_bytes: 8192, version: 1,
      duration_seconds: null, video_codec: 'h264', audio_codec: null,
    },
  })),
});
const withTranscoding = () => ({ ...data(), transcoding: transcoding() });
const smallOutput = () => ({ ...transcoding().profiles[0].current_output!, file_size_bytes: 4 });

test('retrieves an exact full MP4 with fresh Clerk authentication and no Range or ambient credentials', async () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  let tokens = 0;
  const api = new PlaygroundApi(origin, async options => {
    assert.deepEqual(options, { skipCache: true });
    return `fixture-${++tokens}`;
  }, async (url, options) => {
    assert.equal(url, `${origin}${smallOutput().url}`);
    const headers = new Headers(options?.headers);
    assert.equal(headers.get('authorization'), `Bearer fixture-${tokens}`);
    assert.equal(headers.has('range'), false);
    assert.equal(options?.credentials, 'omit');
    assert.equal(options?.redirect, 'error');
    assert.equal(options?.cache, 'no-store');
    return new Response(bytes, { headers: { 'content-type': 'video/mp4', 'content-length': '4' } });
  });
  for (let index = 0; index < 2; index++) {
    const blob = await api.rendition(id, '360p', smallOutput(), signal());
    assert.equal(blob.type, 'video/mp4');
    assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), bytes);
  }
  assert.equal(tokens, 2);
  await assert.rejects(api.rendition(id, '360p', { ...smallOutput(), url: `https://elsewhere.test${smallOutput().url}` }, signal()), PlaygroundError);
  await assert.rejects(api.rendition(id, '480p', smallOutput(), signal()), PlaygroundError);
  await assert.rejects(api.rendition(id, '360p', { ...smallOutput(), file_size_bytes: maxRenditionBytes + 1 }, signal()), /50 MiB/);
  assert.equal(tokens, 2);
});

test('rendition reads reject partial, invalid, truncated and oversized responses and sanitize denials', async () => {
  let response: Response;
  const api = new PlaygroundApi(origin, async () => 'fixture', async () => response);
  for (const [status, mime, length, size, message] of [
    [206, 'video/mp4', '4', 4, /unexpected response/],
    [200, 'text/html', '4', 4, /unexpected response/],
    [200, 'video/mp4', 'bad', 4, /unexpected response/],
    [200, 'video/mp4', '3', 4, /does not match/],
    [200, 'video/mp4', null, 0, /does not match/],
    [200, 'video/mp4', '4', 3, /does not match/],
    [200, 'video/mp4', null, 5, /does not match/],
    [200, 'video/mp4', String(maxRenditionBytes + 1), 0, /50 MiB/],
    [401, 'text/plain', null, 4, SessionUnavailable],
    [403, 'text/plain', null, 4, /rejected/],
    [404, 'text/plain', null, 4, /unavailable/],
    [409, 'text/plain', null, 4, /latest job status/],
    [429, 'text/plain', null, 4, /limiting rendition requests \(HTTP 429\)/],
    [500, 'text/plain', null, 4, /could not serve this rendition \(HTTP 500\)/],
    [503, 'text/plain', null, 4, /authentication service is unavailable \(HTTP 503\)/],
  ] as const) {
    const headers = new Headers({ 'content-type': mime });
    if (length !== null) headers.set('content-length', length);
    response = new Response(new Uint8Array(size), { status, headers });
    await assert.rejects(api.rendition(id, '360p', smallOutput(), signal()), message);
  }
  let cancelled = false;
  response = new Response(new ReadableStream({
    start(stream) { stream.enqueue(new Uint8Array(maxRenditionBytes + 1)); },
    cancel() { cancelled = true; },
  }), { headers: { 'content-type': 'video/mp4' } });
  await assert.rejects(api.rendition(id, '360p', { ...smallOutput(), file_size_bytes: maxRenditionBytes }, signal()), /50 MiB/);
  assert.equal(cancelled, true);
});

test('rendition deadline covers both token acquisition and reading the response body', async t => {
  const original = AbortSignal.timeout;
  t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    assert.equal(ms, 60_000);
    return original(15);
  });
  const keepAlive = setTimeout(() => {}, 2000);
  try {
    const waitingForToken = new PlaygroundApi(origin, () => new Promise(() => {}), async () => assert.fail('no request'));
    await assert.rejects(waitingForToken.rendition(id, '360p', smallOutput(), signal()), /timed out after 60 seconds/);
    let cancelled = false;
    const waitingForBody = new PlaygroundApi(origin, async () => 'fixture', async () => new Response(new ReadableStream({
      cancel() { cancelled = true; },
    }), { headers: { 'content-type': 'video/mp4' } }));
    await assert.rejects(waitingForBody.rendition(id, '360p', smallOutput(), signal()), /timed out after 60 seconds/);
    assert.equal(cancelled, true);
  } finally { clearTimeout(keepAlive); }
});

test('validates MP4 extension, MIME, empty files, filename and 25 MiB limit', () => {
  assert.equal(validateVideo(file()), '');
  assert.equal(validateVideo({ name: 'clip.MP4', type: '', size: maxVideoBytes }), '');
  for (const f of [
    { name: 'clip.mov', type: 'video/mp4', size: 1 }, { name: 'clip.mp4', type: 'text/plain', size: 1 },
    { name: 'clip.mp4', type: 'video/mp4', size: 0 }, { name: 'clip.mp4', type: 'video/mp4', size: maxVideoBytes + 1 },
    { name: 'a'.repeat(256) + '.mp4', type: 'video/mp4', size: 1 },
  ]) assert.notEqual(validateVideo(f), '');
});

test('validates the configured API origin and exact same-origin asset routes', () => {
  assert.equal(apiOrigin(origin + '/'), origin);
  for (const raw of [undefined, '', 'file:///tmp/api', 'http://example.com', origin + '/v1', 'https://user:secret@example.com']) {
    assert.throws(() => apiOrigin(raw), PlaygroundError);
  }
  for (const raw of [`https://evil.test/v1/media/${id}/upload`, `//evil.test/v1/media/${id}/upload`,
    `/v1/media/${id}/upload?token=secret`, `${origin}/other`, `/v1/media/${id}/a/../upload`]) {
    assert.throws(() => assetUrl(origin, id, raw, 'upload'), /unsafe/);
  }
  assert.equal(assetUrl(origin, id, registration().upload_url, 'upload'), origin + registration().upload_url);
  assert.throws(() => assetUrl(origin, 'not-an-id', '/upload', 'upload'));
});

test('acquires fresh Clerk tokens, checks project, registers without authority IDs and uploads exact File bytes', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  let tokens = 0;
  const f = file();
  const api = new PlaygroundApi(origin, async options => {
    assert.deepEqual(options, { skipCache: true }); return `test-session-${++tokens}`;
  }, async (url, init) => {
    calls.push({ url: String(url), init: init! });
    return calls.length === 1 ? json({ id: 'project', name: 'Playground' }) : calls.length === 2 ? json(registration(), 201) : json({});
  });
  assert.deepEqual(await api.project(signal()), { id: 'project', name: 'Playground' });
  const registered = await api.register(f, signal());
  await api.upload(f, registered, signal());
  assert.equal(tokens, 2); // Upload uses its capability, not a Clerk JWT.
  assert.equal(calls[0].url, origin + '/v1/browser/project');
  assert.equal(calls[1].url, origin + '/v1/browser/media');
  assert.deepEqual(JSON.parse(String(calls[1].init.body)), {
    original_filename: 'clip.mp4', mime_type: 'video/mp4', file_size_bytes: f.size, transcoding: { enabled: false },
  });
  assert.equal(calls[2].init.method, 'PUT');
  assert.equal(calls[2].init.body, f);
  const headers = new Headers(calls[2].init.headers);
  assert.equal(headers.get('authorization'), 'Bearer test-upload-capability');
  assert.equal(headers.get('content-type'), 'video/mp4');
  assert.equal(headers.has('content-length'), false); // Browser owns this forbidden header.
  for (const c of calls) {
    assert.equal(c.init.credentials, 'omit'); assert.equal(c.init.redirect, 'error');
    assert.equal(c.init.referrerPolicy, 'no-referrer'); assert.equal(c.init.cache, 'no-store');
  }
});

test('registers the selected profiles in order and rejects empty, duplicate and invalid selections before fetching', async () => {
  const bodies: unknown[] = [];
  let tokens = 0;
  const api = new PlaygroundApi(origin, async () => { tokens++; return 'session'; }, async (_url, init) => {
    bodies.push(JSON.parse(String(init!.body)));
    return json(registration(), 201);
  });
  const source = file();
  await assert.rejects(api.register(source, signal(), { enabled: true, profiles: [] }), /Select at least one/);
  await assert.rejects(api.register(source, signal(), { enabled: true, profiles: ['360p', '360p'] }), /only once/);
  await assert.rejects(api.register(source, signal(), { enabled: true, profiles: ['240p' as '360p'] }), PlaygroundError);
  assert.equal(tokens, 0);
  await api.register(source, signal(), { enabled: true, profiles: ['720p', '360p', '480p'] });
  assert.deepEqual(bodies, [{
    original_filename: source.name, mime_type: 'video/mp4', file_size_bytes: source.size,
    transcoding: { enabled: true, profiles: ['720p', '360p', '480p'] },
  }]);
});

test('requires the browser transcoding contract on enabled runs and accepts older disabled responses', async () => {
  let dto: MediaStatus = data();
  const api = new PlaygroundApi(origin, async () => 'test-session', async () => json(dto));
  assert.deepEqual(await api.status(id, signal(), { enabled: false }), dto);
  await assert.rejects(api.status(id, signal(), selection), /does not return transcoding status/);
  dto = withTranscoding();
  assert.deepEqual(await api.status(id, signal(), selection), dto);
  dto = { ...data(), transcoding: { mode: null, requested_profiles: [], resolution: 'unavailable', profiles: [] } };
  assert.equal(processingSummary(await api.status(id, signal(), selection)).outcome, 'unavailable');
});

test('rejects malformed or inconsistent rendition responses before displaying them', async () => {
  const valid = transcoding();
  const [low, medium] = valid.profiles;
  let payload: unknown;
  const api = new PlaygroundApi(origin, async () => 'test-session', async () => json({ ...data(), transcoding: payload }));
  for (const invalid of [
    null,
    { ...valid, mode: 'manual' },
    { ...valid, resolution: 'unknown' },
    { ...valid, requested_profiles: ['360p', '360p'] },
    { ...valid, requested_profiles: ['360p', '240p'] },
    { ...valid, requested_profiles: ['480p', '360p'], profiles: [medium, low] },
    { ...valid, profiles: [low, low] },
    { ...valid, profiles: [low] },
    ...[
      { outcome: 'completed' }, { outcome: 'pending', current_output: null, job_status: null },
      { outcome: 'skipped', current_output: null, job_status: null },
      { current_output: null }, { job_status: null }, { job_status: 'running' }, { skip_reason: 'private skip' },
      ...[
        { url: `https://outside.test${low.current_output!.url}` },
        { url: `${low.current_output!.url}?token=secret` },
        { url: `/v1/media/${id}/renditions/360p` },
        { url: medium.current_output!.url },
        { file_size_bytes: 0 }, { file_size_bytes: Number.MAX_SAFE_INTEGER + 1 }, { version: 1.5 },
        { mime_type: 'image/jpeg' }, { height: '360' }, { duration_seconds: undefined }, { audio_codec: 42 },
      ].map(output => ({ current_output: { ...low.current_output!, ...output } })),
    ].map(entry => ({ ...valid, profiles: [{ ...low, ...entry }, medium] })),
  ]) {
    payload = invalid;
    await assert.rejects(api.status(id, signal(), selection), /unexpected response/);
  }
});

test('null or rejected Clerk sessions never make API requests', async () => {
  for (const getToken of [async () => null, async (): Promise<string> => { throw new Error('private session'); }]) {
    const api = new PlaygroundApi(origin, getToken, async () => { assert.fail('No unauthenticated request'); });
    await assert.rejects(api.project(signal()), /session has expired/);
  }
});

test('cancellation interrupts stalled Clerk token acquisition before any network request', async () => {
  const controller = new AbortController();
  const api = new PlaygroundApi(origin, () => new Promise(() => {}), async () => { assert.fail('No request after cancellation'); });
  const pending = api.project(controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

test('unsafe registration and thumbnail URLs cannot exfiltrate either credential', async () => {
  let requests = 0;
  const api = new PlaygroundApi(origin, async () => 'session', async () => {
    requests++; return json({ ...registration(), upload_url: 'https://evil.test/upload' });
  });
  await assert.rejects(api.register(file(), signal()), /unsafe/);
  await assert.rejects(api.thumbnail(id, 'https://evil.test/thumb.jpg', signal()), /unsafe/);
  assert.equal(requests, 1);
});

test('expired upload capabilities fail before network I/O', async () => {
  const api = new PlaygroundApi(origin, async () => 'session', async () => { assert.fail('No expired upload'); });
  await assert.rejects(api.upload(file(), { id, url: registration().upload_url, token: 'test', expiresAt: 0 }, signal()), /expired/);
});

test('curates status fields and fetches JPEGs with a fresh Clerk token', async () => {
  let calls = 0;
  const api = new PlaygroundApi(origin, async () => 'fresh-session', async (url, init) => {
    calls++;
    assert.equal(new Headers(init!.headers).get('authorization'), 'Bearer fresh-session');
    if (calls === 1) return json({ ...data(), metadata: { secret: true }, storage_key: '/private', account_id: 'private' });
    assert.equal(String(url), origin + `/v1/browser/media/${id}/thumbnail`);
    return new Response(new Uint8Array([255, 216, 255, 217]), { headers: { 'content-type': 'image/jpeg' } });
  });
  const status = await api.status(id, signal());
  assert.deepEqual(status, data());
  assert.equal((await api.thumbnail(id, status.thumbnail.url!, signal())).type, 'image/jpeg');
});

test('malformed status or a non-JPEG thumbnail is rejected without exposing raw response details', async () => {
  const api = new PlaygroundApi(origin, async () => 'session', async () => json({ secret: 'private' }));
  await assert.rejects(api.status(id, signal()), PlaygroundError);
  await assert.rejects(api.thumbnail(id, `/v1/browser/media/${id}/thumbnail`, signal()), PlaygroundError);
  assert.doesNotMatch(safeError(new Error('private token')), /private token/);
});

for (const [status, code, message] of [
  [401, 'unauthorized', /session has expired/],
  [403, 'account_not_linked', /not linked/],
  [403, 'no_active_project', /No active project/],
  [409, 'project_selection_ambiguous', /More than one active/],
  [503, 'authentication_unavailable', /temporarily unavailable/],
] as const) {
  test(`sanitizes API error ${status} ${code}`, async () => {
    const api = new PlaygroundApi(origin, async () => 'session', async () => json({ error: code, message: 'private raw error' }, status));
    await assert.rejects(api.project(signal()), message);
  });
}

test('network/CORS and browser upload-length failures have actionable, non-secret messages', async () => {
  const api = new PlaygroundApi(origin, async () => 'session', async () => { throw new Error('private URL and token'); });
  await assert.rejects(api.project(signal()), /CORS/);
  const uploadApi = new PlaygroundApi(origin, async () => 'session', async () => json({ error: 'length_required' }, 411));
  await assert.rejects(uploadApi.upload(file(), { id, url: registration().upload_url, token: 'secret', expiresAt: Date.now() + 1000 }, signal()), /browser-generated upload length/);
});

test('polling does not confuse upload ready with processing completion or overlap requests', async () => {
  let calls = 0, active = 0, maxActive = 0;
  const result = await pollMedia({ status: async () => {
    maxActive = Math.max(maxActive, ++active);
    const status = data();
    if (++calls === 1) status.processing[1].status = 'processing';
    await Promise.resolve(); active--; return status;
  } }, id, signal(), () => {}, { intervalMs: 1, timeoutMs: 1000 });
  assert.equal(calls, 2); assert.equal(maxActive, 1);
  assert.equal(result.processing[1].status, 'completed');
});

test('polling stops on terminal failures and retries bounded transient read failures', async () => {
  let calls = 0;
  await pollMedia({ status: async () => {
    if (++calls < 3) throw new PlaygroundError('temporary', true);
    return data();
  } }, id, signal(), () => {}, { intervalMs: 1, timeoutMs: 1000 });
  assert.equal(calls, 3);
  const failed = await pollMedia({ status: async () => {
    const status = data(); status.processing[0].status = 'failed'; return status;
  } }, id, signal(), () => {});
  assert.deepEqual(processingSummary(failed), { metadata: 'failed', thumbnail: 'ready', outcome: 'partial', skipped: 0 });
});

test('polls through metadata resolution, then keeps going after one rendition fails', async () => {
  const values = [
    { ...withTranscoding(), transcoding: { ...transcoding(), resolution: 'awaiting_metadata',
      profiles: selection.profiles.map(profile => ({ profile, outcome: 'pending', job_status: null, skip_reason: null, current_output: null })) } },
    { ...withTranscoding(), transcoding: { ...transcoding(), profiles: [
      { profile: '360p', outcome: 'failed', job_status: 'failed', skip_reason: null, current_output: null },
      { profile: '480p', outcome: 'processing', job_status: 'processing', skip_reason: null, current_output: null },
    ] } },
  ] satisfies MediaStatus[];
  values[0].processing[0].status = 'processing';
  const settled = withTranscoding();
  settled.transcoding.profiles[0] = values[1].transcoding.profiles[0];
  let index = 0;
  const outcomes: string[] = [];
  const result = await pollMedia({ status: async () => [...values, settled][index++] }, id, signal(),
    status => outcomes.push(processingSummary(status).outcome), { intervalMs: 1 });
  assert.deepEqual(outcomes, ['processing', 'processing', 'partial']);
  assert.equal(result.transcoding?.profiles[1].current_output?.file_size_bytes, 8192);
});

test('metadata failure and blocked renditions do not stop an independent thumbnail job', async () => {
  let reads = 0;
  const outcomes: string[] = [];
  const result = await pollMedia({ status: async () => {
    const result = withTranscoding();
    result.processing[0].status = 'failed';
    result.transcoding.resolution = 'blocked';
    result.transcoding.profiles = selection.profiles.map(profile => ({
      profile, outcome: 'blocked', job_status: null, skip_reason: null, current_output: null,
    }));
    if (++reads === 1) {
      result.thumbnail = { status: 'processing' };
      result.processing[1].status = 'processing';
    }
    return result;
  } }, id, signal(), status => outcomes.push(processingSummary(status).outcome), { intervalMs: 1 });
  assert.deepEqual(outcomes, ['processing', 'partial']);
  assert.equal(processingSummary(result).metadata, 'failed');
  assert.equal(processingSummary(result).thumbnail, 'ready');
});

test('a current rendition survives queued, processing and failed newer jobs; older generic failures do not override it', async () => {
  const latestStates = ['queued', 'processing', 'failed'] as const;
  const outcomes: string[] = [];
  let index = 0;
  const result = await pollMedia({ status: async () => {
    const status = withTranscoding();
    status.transcoding.profiles[0].job_status = latestStates[index++];
    status.processing.push({ operation: 'transcode', status: 'failed' });
    return status;
  } }, id, signal(), status => outcomes.push(processingSummary(status).outcome), { intervalMs: 1 });
  assert.deepEqual(outcomes, ['processing', 'processing', 'partial']);
  assert.ok(result.transcoding?.profiles[0].current_output);
  result.transcoding!.profiles[0].job_status = 'completed';
  assert.equal(processingSummary(result).outcome, 'complete');
});

test('all skipped, mixed skips, completed without output and blocked resolutions settle distinctly', () => {
  const status = withTranscoding();
  const ready = status.transcoding.profiles[0];
  const skip = (profile: Rendition['profile']): Rendition => ({
    profile, outcome: 'skipped', job_status: null, skip_reason: 'SOURCE_ALREADY_WITHIN_PROFILE', current_output: null,
  });
  status.transcoding.profiles = [skip('360p'), skip('480p')];
  assert.equal(processingSummary(status).outcome, 'skipped');
  assert.equal(processingSummary(status).skipped, 2);
  status.transcoding.profiles[0] = ready;
  assert.equal(processingSummary(status).outcome, 'skipped');
  status.transcoding.profiles[1] = { ...skip('480p'), outcome: 'unavailable', job_status: 'completed', skip_reason: null };
  assert.equal(processingSummary(status).outcome, 'unavailable');
  status.transcoding.resolution = 'blocked';
  status.transcoding.profiles[1] = { ...skip('480p'), outcome: 'blocked', skip_reason: null };
  status.processing[0].status = 'failed';
  assert.equal(processingSummary(status).outcome, 'partial');
  status.thumbnail = { status: 'processing' };
  assert.equal(processingSummary(status).outcome, 'processing');
  status.transcoding.profiles[0] = { ...skip('360p'), outcome: 'blocked', skip_reason: null };
  status.thumbnail = { status: 'failed' };
  status.processing[1].status = 'failed';
  assert.equal(processingSummary(status).outcome, 'failed');
});

test('status retries exhaust after three retries, and a new poll recovers with reads only', async () => {
  const calls: string[] = [];
  const api = new PlaygroundApi(origin, async () => 'test-session', async (url, init) => {
    assert.equal(String(url), `${origin}/v1/browser/media/${id}`);
    calls.push(init?.method ?? 'GET');
    return calls.length <= 4 ? json({ error: 'temporarily_unavailable' }, 503) : json(data());
  });
  await assert.rejects(pollMedia(api, id, signal(), () => assert.fail('no successful reads'), { intervalMs: 1 }), /temporarily unavailable/);
  assert.deepEqual(calls, Array(4).fill('GET'));
  await pollMedia(api, id, signal(), () => {}, { intervalMs: 1 });
  assert.deepEqual(calls, Array(5).fill('GET'));
});

test('abort stops waiting/in-flight polling without stale results; deadline is bounded', async () => {
  const controller = new AbortController();
  let reads = 0;
  const polling = pollMedia({ status: async () => {
    reads++; const status = data(); status.processing = []; return status;
  } }, id, controller.signal, () => { controller.abort(); }, { intervalMs: 1 });
  await assert.rejects(polling, { name: 'AbortError' });
  assert.equal(reads, 1);
  let emitted = 0;
  const second = new AbortController();
  await assert.rejects(pollMedia({ status: async () => {
    second.abort(); return data();
  } }, id, second.signal, () => { emitted++; }), { name: 'AbortError' });
  assert.equal(emitted, 0);
  await assert.rejects(pollMedia({ status: async () => ({ ...data(), processing: [] }) },
    id, signal(), () => {}, { intervalMs: 1, timeoutMs: 5 }), PollingTimeout);
});

test('thumbnail object URLs are revoked on replacement/cleanup and never created after cancellation', () => {
  const urls = new ThumbnailUrl();
  const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
  const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
  const revoked: string[] = []; let count = 0;
  URL.createObjectURL = () => `blob:test-${++count}`; URL.revokeObjectURL = url => { revoked.push(url); };
  try {
    assert.equal(urls.replace(blob, signal()), 'blob:test-1');
    urls.replace(blob, signal()); urls.clear(); urls.clear();
    assert.deepEqual(revoked, ['blob:test-1', 'blob:test-2']);
    assert.throws(() => urls.replace(blob, AbortSignal.abort()), { name: 'AbortError' });
    assert.equal(count, 2);
  } finally { URL.createObjectURL = create; URL.revokeObjectURL = revoke; }
});

test('formats available metadata with units and honest missing-value placeholders', () => {
  const fields = formatMetadata(data());
  assert.equal(fields.find(f => f.label === 'Resolution')!.value, '640 × 360');
  assert.equal(fields.find(f => f.label === 'Bitrate')!.value, '500 kb/s');
  assert.equal(fields.find(f => f.label === 'Audio codec')!.value, 'Not available');
  assert.equal(fields.find(f => f.label === 'Duration')!.value, '1.25 s');
});
