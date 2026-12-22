import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from '@playwright/test';
import { build } from 'vite';
import { profiles, type MediaStatus } from '../app/product/playground-api.ts';

const id = '01900000-0000-7000-8000-000000000001';
const origin = 'http://127.0.0.1:3000';
const website = 'http://127.0.0.1:4173';
const selectedProject = '01900000-0000-7000-8000-000000000009';
// One second of generated black 32 × 32 H.264 video, with no audio.
const mp4 = Buffer.from(
  'AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMybW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlx0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAACAAAAAgAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAAAAABAAAAAAHUbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAQABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABf21pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAT9zdGJsAAAAt3N0c2QAAAAAAAAAAQAAAKdhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAACAAIABIAAAASAAAAAAAAAABFUxhdmM2My4yNC4xMDAgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALWF2Y0MBQsAK/+EAFmdCwAraJbARAAADAAEAAAMACA8SJqABAARozg/IAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAAAXAAAAAAAAAAGHN0dHMAAAAAAAAAAQAAAAQAABAAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAAAcc3RzYwAAAAAAAAABAAAAAQAAAAQAAAABAAAAJHN0c3oAAAAAAAAAAAAAAAQAAAAQAAAACgAAAAoAAAAKAAAAFHN0Y28AAAAAAAAAAQAAA2IAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYzLjE2LjEwMAAAAAhmcmVlAAAANm1kYXQAAAAMZYiEOiYoAAkCyddeAAAABkGaIBCiwAAAAAZBmkAQosAAAAAGQZpgEKLA',
  'base64',
);

declare global {
  interface Window {
    playgroundUrls: { created: string[]; revoked: string[] };
    abortedPlaygroundRequests: { method: string; url: string }[];
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(finish => { resolve = finish; });
  return { promise, resolve };
}

async function uiFixture(options: {
  pending?: boolean; denied?: boolean; uploadFailure?: boolean; full?: boolean;
  holdProject?: () => Promise<void>; holdUpload?: () => Promise<void>;
  status?: (read: number) => Partial<MediaStatus> | Promise<Partial<MediaStatus>>;
  rendition?: (path: string) => number | Promise<number>;
  shortenDeadline?: boolean;
  multipleProjects?: boolean;
} = {}) {
  const result = await build({
    configFile: false, logLevel: 'silent',
    define: {
      'import.meta.env.VITE_LUMEN_API_BASE_URL': JSON.stringify(origin),
      'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': '"pk_test_offline-harness"',
      'process.env.NODE_ENV': '"production"',
    },
    plugins: [{
      name: 'offline-clerk',
      enforce: 'pre',
      resolveId: id => id === '@clerk/react' ? '\0offline-clerk' : undefined,
      load: id => id === '\0offline-clerk' ? `
        import { useSyncExternalStore } from 'react';
        let session = 'first';
        export function useAuth() {
          const sessionId = useSyncExternalStore(
            listener => {
              const change = event => { session = event.detail; listener(); };
              window.addEventListener('test-session-change', change);
              return () => window.removeEventListener('test-session-change', change);
            },
            () => session,
          );
          return { isLoaded: true, isSignedIn: !!sessionId, userId: 'fixture', sessionId, getToken: async () => 'test-session' };
        }
        export const useClerk = () => ({});
      ` : undefined,
    }],
    build: {
      write: false, lib: { entry: 'scripts/fixtures/playground-harness.tsx', formats: ['es'] }, minify: false,
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!('output' in bundle)) throw new Error('Unexpected watcher');
  const output = bundle.output;
  const chunk = output.find(entry => entry.type === 'chunk' && entry.isEntry);
  if (!chunk || chunk.type !== 'chunk') throw new Error('Missing test bundle');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => console.error('Offline harness error:', error.message));
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 2; canvas.height = 2;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const calls: { method: string; path: string; authorization: string | undefined; body: unknown }[] = [];
  const projectScopes: { path: string; project: string | null }[] = [];
  let reads = 0;
  await page.addInitScript(shortenDeadline => {
    window.playgroundUrls = { created: [], revoked: [] };
    window.abortedPlaygroundRequests = [];
    const fetch = window.fetch;
    window.fetch = (input, init) => {
      init?.signal?.addEventListener('abort', () =>
        window.abortedPlaygroundRequests.push({ method: init.method ?? 'GET', url: String(input) }), { once: true });
      return fetch(input, init);
    };
    const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = blob => { const url = create(blob); window.playgroundUrls.created.push(url); return url; };
    URL.revokeObjectURL = url => { window.playgroundUrls.revoked.push(url); revoke(url); };
    if (shortenDeadline) {
      const timeout = AbortSignal.timeout;
      AbortSignal.timeout = ms => timeout(ms === 180_000 ? 750 : ms);
    }
  }, Boolean(options.shortenDeadline));
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === website && url.pathname === '/') return route.fulfill({
      contentType: 'text/html', body: '<!doctype html><title>Offline UI</title><div id="root"></div><script type="module" src="/harness.js"></script>',
    });
    if (url.origin === website && url.pathname === '/harness.js') return route.fulfill({ contentType: 'text/javascript', body: chunk.code });
    if (url.origin !== origin) return route.abort();
    const headers = { 'access-control-allow-origin': website, 'access-control-allow-methods': 'GET,POST,PUT',
      'access-control-allow-headers': 'authorization,content-type' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    calls.push({ method: request.method(), path: url.pathname, authorization: (await request.allHeaders()).authorization,
      body: request.method() === 'POST' ? request.postDataJSON() : undefined });
    projectScopes.push({ path: url.pathname, project: url.searchParams.get('project') });
    if (options.denied) return route.fulfill({ status: 401, headers, json: { error: 'unauthorized', message: 'private raw details' } });
    if (url.pathname === '/v1/browser/project') {
      await options.holdProject?.();
      if (options.multipleProjects) {
        if (url.searchParams.get('project') !== selectedProject) {
          return route.fulfill({ status: 409, headers, json: { error: 'project_selection_ambiguous' } });
        }
        return route.fulfill({ headers, json: { id: selectedProject, name: 'Delivery' } });
      }
      return route.fulfill({ headers, json: { id: 'project', name: 'Demo project' } });
    }
    if (url.pathname === '/v1/browser/dashboard/projects' && options.multipleProjects) {
      return route.fulfill({ headers, json: { projects: [
        { id, name: 'Studio', status: 'active' },
        { id: selectedProject, name: 'Delivery', status: 'active' },
      ] } });
    }
    if (url.pathname === '/v1/browser/media') return route.fulfill({ status: 201, headers, json: {
      id, upload_url: `/v1/media/${id}/upload`, upload_token: 'test-upload-capability', upload_expires_at: new Date(Date.now() + 60000).toISOString(),
    } });
    if (url.pathname.endsWith('/upload')) {
      await options.holdUpload?.();
      return route.fulfill({ status: options.uploadFailure ? 409 : 200, headers, json: {} });
    }
    if (url.pathname.endsWith('/thumbnail')) return route.fulfill({ headers: { ...headers, 'content-type': 'image/jpeg' },
      body: Buffer.from(jpeg, 'base64') });
    if (url.pathname.includes('/renditions/') && options.rendition) {
      const status = await options.rendition(url.pathname);
      return route.fulfill({ status, headers: { ...headers, 'content-type': 'video/mp4' }, body: mp4 });
    }
    if (url.pathname !== `/v1/browser/media/${id}`) return route.abort();
    return route.fulfill({ headers, json: {
      id, status: 'ready', original_filename: 'clip.mp4', file_size_bytes: 10, uploaded_bytes: 10,
      technical: { duration_seconds: 2, width: 640, height: 360, video_codec: 'h264', audio_codec: null, bitrate: 500000, frame_rate: 30 },
      thumbnail: { status: options.pending ? 'processing' : 'ready', url: `/v1/browser/media/${id}/thumbnail` },
      processing: [{ operation: 'extract_metadata', status: 'completed' },
        { operation: 'generate_thumbnail', status: options.pending ? 'processing' : 'completed' }],
      ...(options.full ? { transcoding: {
        mode: 'client_selected', resolution: 'resolved', requested_profiles: profiles,
        profiles: profiles.map(profile => ({
          profile, outcome: 'skipped', job_status: null, skip_reason: 'SOURCE_ALREADY_WITHIN_PROFILE', current_output: null,
        })),
      } } : {}),
      ...await options.status?.(++reads),
    } });
  });
  await page.goto(options.full ? website + '/?full' : website);
  return { page, browser, calls, projectScopes };
}

test('a multi-project playground waits for a selection and scopes registration and reads', async () => {
  const { page, browser, calls, projectScopes } = await uiFixture({ full: true, multipleProjects: true });
  try {
    await page.locator('input[type=file]').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: mp4 });
    await page.getByRole('button', { name: 'Process video' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Project', { exact: true }).waitFor();
    assert.equal(calls.some(call => call.method === 'POST'), false);
    await dialog.getByLabel('Project', { exact: true }).selectOption(selectedProject);
    await dialog.getByRole('button', { name: 'Continue with project' }).click();
    await dialog.getByRole('heading', { name: 'Video results' }).waitFor();
    assert.equal(calls.filter(call => call.method === 'POST').length, 1);
    assert.deepEqual(calls.find(call => call.method === 'POST')?.body, {
      original_filename: 'clip.mp4', mime_type: 'video/mp4', file_size_bytes: mp4.length,
      transcoding: { enabled: true, profiles },
    });
    assert.ok(projectScopes.some(request => request.path === '/v1/browser/media' && request.project === selectedProject));
    assert.ok(projectScopes.some(request => request.path === `/v1/browser/media/${id}` && request.project === selectedProject));
    assert.ok(projectScopes.some(request => request.path.endsWith('/upload') && request.project === null));
  } finally {
    await browser.close();
  }
});

test('Chromium sends the raw File and upload capability through mocked transport, without a server listener', { timeout: 30000 }, async () => {
  const module = stripTypeScriptTypes(await readFile('app/product/playground-api.ts', 'utf8'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const id = '01900000-0000-7000-8000-000000000001';
    const origin = 'http://127.0.0.1:3000';
    const website = 'http://127.0.0.1:4173';
    let uploadLength: string | undefined;
    let uploaded: Buffer | null = null;
    let authorization = '';
    await page.route('**/*', async route => {
      const request = route.request(), url = request.url();
      if (url === website + '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Offline upload check</title>' });
      if (url === website + '/api.js') return route.fulfill({ contentType: 'text/javascript', body: module });
      const headers = { 'access-control-allow-origin': website,
        'access-control-allow-methods': 'POST,PUT,GET', 'access-control-allow-headers': 'authorization,content-type' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (url === origin + '/v1/browser/media') return route.fulfill({
        status: 201, headers, json: { id, upload_token: 'test-upload-capability', upload_url: `/v1/media/${id}/upload`,
          upload_expires_at: new Date(Date.now() + 60000).toISOString() },
      });
      if (url === origin + `/v1/media/${id}/upload`) {
        const all = await request.allHeaders();
        uploadLength = all['content-length']; authorization = all.authorization;
        uploaded = request.postDataBuffer();
        return route.fulfill({ status: 200, headers, json: {} });
      }
      return route.abort();
    });
    await page.goto(website);
    const length = await page.evaluate(async ({ website, origin }) => {
      const { PlaygroundApi } = await import(website + '/api.js');
      const api = new PlaygroundApi(origin, async () => 'test-session');
      const file = new File([new Uint8Array([0, 0, 0, 16, 102, 116, 121, 112, 105, 115, 111, 109, 0, 0, 0, 0])],
        'clip.mp4', { type: 'video/mp4' });
      const signal = new AbortController().signal;
      const registered = await api.register(file, signal);
      await api.upload(file, registered, signal);
      return file.size;
    }, { website, origin });
    // Interception can precede transport-generated headers. This is NOT a wire-level length proof.
    if (uploadLength !== undefined) assert.equal(Number(uploadLength), length);
    assert.equal((uploaded as Buffer | null)?.length, length);
    assert.equal(authorization, 'Bearer test-upload-capability');
  } finally { await browser.close(); }
});

test('offline UI displays real DTO fields and authenticated blob URLs, then revokes on unmount', { timeout: 30000 }, async () => {
  const f = await uiFixture();
  try {
    await f.page.getByRole('heading', { name: 'Video results' }).waitFor();
    await f.page.getByText('Metadata and thumbnail jobs completed.', { exact: true }).waitFor();
    assert.equal(await f.page.getByText('640 × 360', { exact: true }).count(), 1);
    assert.equal(await f.page.getByText('Not available', { exact: true }).count(), 1);
    assert.match(await f.page.locator('img').getAttribute('src') ?? '', /^blob:/);
    await f.page.waitForFunction(() => (document.querySelector('img')?.naturalWidth ?? 0) > 0);
    assert.equal(f.calls.find(c => c.path.endsWith('/thumbnail'))?.authorization, 'Bearer test-session');
    await f.page.getByRole('button', { name: 'Unmount playground' }).click();
    const urls = await f.page.evaluate(() => window.playgroundUrls);
    assert.equal(urls.created.length, 1); assert.deepEqual(urls.revoked, urls.created);
  } finally { await f.browser.close(); }
});

test('offline UI cancels polling on stop and file replacement without stale requests', { timeout: 30000 }, async () => {
  const f = await uiFixture({ pending: true });
  try {
    await f.page.getByRole('heading', { name: 'Video results' }).waitFor();
    await f.page.getByRole('button', { name: 'Stop waiting' }).click();
    await f.page.getByText(/Stopped waiting in this browser/).waitFor();
    const reads = f.calls.filter(c => c.path === `/v1/browser/media/${id}`).length;
    await f.page.waitForTimeout(2200);
    assert.equal(f.calls.filter(c => c.path === `/v1/browser/media/${id}`).length, reads);
    await f.page.getByRole('button', { name: 'Check status again' }).click();
    await f.page.getByRole('button', { name: 'New file' }).click();
    await f.page.waitForFunction(() => document.body.textContent?.includes('Upload received.'));
    await f.page.getByRole('button', { name: 'Unmount playground' }).click();
    const all = f.calls.length;
    await f.page.waitForTimeout(2200);
    assert.equal(f.calls.length, all);
  } finally { await f.browser.close(); }
});

test('offline UI handles expired sessions and never retries a failed one-time upload', { timeout: 30000 }, async () => {
  const denied = await uiFixture({ denied: true });
  try {
    await denied.page.getByRole('alert').getByText(/session has expired/).waitFor();
    assert.equal(denied.calls.length, 1);
    assert.doesNotMatch(await denied.page.locator('body').innerText(), /private raw details|test-session/);
  } finally { await denied.browser.close(); }
  const f = await uiFixture({ uploadFailure: true });
  try {
    await f.page.getByRole('alert').getByText(/token is already used/).waitFor();
    await f.page.getByRole('button', { name: 'Check status again' }).click();
    await f.page.getByText('Metadata and thumbnail jobs completed.', { exact: true }).waitFor();
    assert.equal(f.calls.filter(c => c.method === 'POST').length, 1);
    assert.equal(f.calls.filter(c => c.method === 'PUT').length, 1);
  } finally { await f.browser.close(); }
});

test('confirmed profile selection stays frozen and rendition results never retrieve video', { timeout: 30000 }, async () => {
  const release = deferred<void>();
  const f = await uiFixture({ full: true, holdProject: () => release.promise, status: read => ({
    transcoding: {
      mode: 'client_selected', resolution: 'resolved', requested_profiles: ['480p', '720p'],
      profiles: [
        { profile: '480p', outcome: 'ready', job_status: read === 1 ? 'processing' : 'failed', skip_reason: null, current_output: {
          url: `/v1/browser/media/${id}/renditions/480p`, mime_type: 'video/mp4',
          width: 852, height: 480, file_size_bytes: 12345, version: 1,
          duration_seconds: 2, video_codec: 'h264', audio_codec: 'aac',
        } },
        { profile: '720p', outcome: 'skipped', job_status: null, skip_reason: 'SOURCE_ALREADY_WITHIN_PROFILE', current_output: null },
      ],
    },
  }) });
  try {
    await f.page.getByLabel('MP4 file').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fixture') });
    await f.page.getByText('Rendition settings', { exact: true }).click();
    for (const profile of profiles) await f.page.getByRole('checkbox', { name: new RegExp(`^${profile}`) }).uncheck();
    const process = f.page.getByRole('button', { name: 'Process video' });
    assert.equal(await process.isDisabled(), true);
    assert.equal(f.calls.length, 0);
    await f.page.getByRole('checkbox', { name: /^480p/ }).check();
    await f.page.getByRole('checkbox', { name: /^720p/ }).check();
    await process.click();
    await f.page.getByText('Selected profiles: 480p, 720p', { exact: true }).waitFor();
    await f.page.getByText(/Checking your linked Lumen project/).waitFor();
    // Change the draft behind the dialog as a programmatic change; the confirmed run stays fixed.
    const low = f.page.locator('.playground-options input').first();
    await low.evaluate((input: HTMLInputElement) => input.click());
    release.resolve();
    await f.page.getByText('Latest job: processing', { exact: true }).waitFor();
    assert.equal(await f.page.getByText(/partial success/).count(), 0);
    await f.page.getByText(/Processing completed with partial success/).waitFor();
    await f.page.getByText('Latest job: failed', { exact: true }).waitFor();
    await f.page.getByText('480p: Current output recorded', { exact: true }).waitFor();
    await f.page.getByText(/already fits within/).waitFor();
    await f.page.getByText('852 × 480', { exact: true }).waitFor();
    await f.page.getByText('12,345 bytes', { exact: true }).waitFor();
    await f.page.getByText('aac', { exact: true }).waitFor();
    assert.deepEqual(f.calls.filter(call => call.method === 'POST').map(call => call.body), [{
      original_filename: 'clip.mp4', mime_type: 'video/mp4', file_size_bytes: 7,
      transcoding: { enabled: true, profiles: ['480p', '720p'] },
    }]);
    assert.equal(f.calls.filter(c => c.method === 'PUT').length, 1);
    assert.equal(f.calls.filter(c => c.path.includes('/renditions/')).length, 0);
    assert.equal(await f.page.locator('video, [download]').count(), 0);
    await f.page.keyboard.press('Escape');
    assert.equal(await low.isChecked(), true);
  } finally { release.resolve(); await f.browser.close(); }
});

test('deadline retains results and Check status again only reads the same asset', { timeout: 30000 }, async () => {
  const f = await uiFixture({ shortenDeadline: true, status: read => read === 1 ? {
    thumbnail: { status: 'processing' },
    processing: [{ operation: 'extract_metadata', status: 'completed' }, { operation: 'generate_thumbnail', status: 'processing' }],
  } : {} });
  try {
    await f.page.getByText('Status polling timed out.', { exact: true }).waitFor();
    await f.page.getByRole('heading', { name: 'Video results' }).waitFor();
    await f.page.getByText('640 × 360', { exact: true }).waitFor();
    const before = f.calls.length;
    await f.page.getByRole('button', { name: 'Check status again' }).click();
    await f.page.getByText('Metadata and thumbnail jobs completed.', { exact: true }).waitFor();
    assert.deepEqual(f.calls.slice(before).map(c => [c.method, c.path]), [
      ['GET', `/v1/browser/media/${id}`], ['GET', `/v1/browser/media/${id}/thumbnail`],
    ]);
  } finally { await f.browser.close(); }
});

test('closing the dialog during upload aborts it without polling or replaying the write', { timeout: 30000 }, async () => {
  const release = deferred<void>();
  const uploading = deferred<void>();
  const f = await uiFixture({ full: true, holdUpload: () => { uploading.resolve(); return release.promise; } });
  try {
    await f.page.getByLabel('MP4 file').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fixture') });
    await f.page.getByRole('button', { name: 'Process video' }).click();
    await f.page.getByText(/Uploading MP4 bytes/).waitFor();
    await uploading.promise;
    await f.page.keyboard.press('Escape');
    await f.page.waitForFunction(url => window.abortedPlaygroundRequests.some(request => request.method === 'PUT' && request.url === url),
      `${origin}/v1/media/${id}/upload`);
    assert.deepEqual(f.calls.map(call => call.method), ['GET', 'POST', 'PUT']);
  } finally { release.resolve(); await f.browser.close(); }
});

test('session loss during a status read clears private results and a new session cannot restart the upload', { timeout: 30000 }, async () => {
  const release = deferred<Partial<MediaStatus>>();
  const secondRead = deferred<void>();
  const f = await uiFixture({ full: true, status: read => {
    if (read === 2) { secondRead.resolve(); return release.promise; }
    return {
      thumbnail: { status: 'processing' },
      processing: [{ operation: 'extract_metadata', status: 'completed' }, { operation: 'generate_thumbnail', status: 'processing' }],
    };
  } });
  try {
    await f.page.getByLabel('MP4 file').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('fixture') });
    await f.page.getByRole('button', { name: 'Process video' }).click();
    await f.page.getByRole('heading', { name: 'Video results' }).waitFor();
    await secondRead.promise;
    for (const detail of [null, 'second']) {
      await f.page.evaluate(detail => window.dispatchEvent(new CustomEvent('test-session-change', { detail })), detail);
      await f.page.getByText(/Your Clerk session changed/).waitFor();
      assert.equal(await f.page.getByRole('heading', { name: 'Video results' }).count(), 0);
      assert.equal(await f.page.getByRole('button', { name: 'Check status again' }).count(), 0);
    }
    await f.page.waitForFunction(url => window.abortedPlaygroundRequests.some(request => request.method === 'GET' && request.url === url),
      `${origin}/v1/browser/media/${id}`);
    release.resolve({});
    assert.deepEqual(f.calls.map(call => call.method), ['GET', 'POST', 'PUT', 'GET', 'GET']);
  } finally { release.resolve({}); await f.browser.close(); }
});

const renditionStatus = (): Partial<MediaStatus> => ({
  transcoding: {
    mode: 'client_selected', resolution: 'resolved', requested_profiles: ['360p', '480p', '720p', '1080p'],
    profiles: (['360p', '480p', '720p', '1080p'] as const).map(profile => profile === '1080p'
      ? { profile, outcome: 'skipped', job_status: null, skip_reason: 'SOURCE_ALREADY_WITHIN_PROFILE', current_output: null }
      : { profile, outcome: 'ready', job_status: 'completed', skip_reason: null, current_output: {
        url: `/v1/browser/media/${id}/renditions/${profile}`, mime_type: 'video/mp4',
        width: 32, height: 32, file_size_bytes: profile === '720p' ? 50 * 1024 * 1024 + 1 : mp4.length,
        version: 1, duration_seconds: 1, video_codec: 'h264', audio_codec: null,
      } }),
  },
});

async function openRenditions(page: Awaited<ReturnType<typeof uiFixture>>['page']) {
  await page.getByLabel('MP4 file').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: mp4 });
  await page.getByRole('button', { name: 'Process video' }).click();
}

test('native preview plays a mocked MP4, the download matches its bytes, and the comparison performs no retrieval', { timeout: 30000 }, async () => {
  const f = await uiFixture({ full: true, status: renditionStatus, rendition: () => 200 });
  const reads = () => f.calls.filter(call => call.path.includes('/renditions/'));
  try {
    await openRenditions(f.page);
    await f.page.getByText('Processing completed with skipped profiles.', { exact: true }).waitFor();
    const table = f.page.getByRole('table', { name: 'Recorded source and rendition comparison' });
    assert.match(await table.getByRole('row', { name: /^Source/ }).innerText(), /640 × 360/);
    assert.match(await table.getByRole('row', { name: /^360p/ }).innerText(), /32 × 32/);
    assert.equal(await table.getByRole('row', { name: /^1080p/ }).count(), 0);
    assert.equal(reads().length, 0);
    const selector = f.page.getByLabel('Rendition to preview or download');
    await selector.selectOption('720p');
    await f.page.getByText(/limited to renditions of 50 MiB/).waitFor();
    assert.equal(await f.page.getByRole('button', { name: 'Download 720p MP4' }).count(), 0);
    await selector.selectOption('360p');
    assert.equal(reads().length, 0);
    const load = f.page.getByRole('button', { name: 'Load 360p preview' });
    await load.focus();
    await f.page.keyboard.press('Enter');
    const preview = f.page.locator('video');
    await preview.waitFor();
    assert.match(await preview.getAttribute('src') ?? '', /^blob:/);
    await preview.evaluate(async video => {
      const element = video as HTMLVideoElement;
      if (!element.controls || !element.paused || element.autoplay) throw new Error('Expected native, paused playback');
      await element.play();
    });
    await f.page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 0);
    const download = f.page.waitForEvent('download');
    await f.page.getByRole('button', { name: 'Download 360p MP4' }).click();
    const saved = await download;
    assert.equal(saved.suggestedFilename(), 'lumen-360p.mp4');
    assert.deepEqual(await readFile(await saved.path()), mp4);
    const repeated = f.page.waitForEvent('download');
    await f.page.getByRole('button', { name: 'Download 360p MP4' }).click();
    assert.deepEqual(await readFile(await (await repeated).path()), mp4);
    assert.deepEqual(reads().map(({ method, path, authorization }) => [method, path, authorization]), [
      ['GET', `/v1/browser/media/${id}/renditions/360p`, 'Bearer test-session'],
    ]);
    const previewUrl = await preview.getAttribute('src');
    await selector.selectOption('480p');
    assert.equal(await preview.count(), 0);
    assert.equal(reads().length, 1);
    assert.ok(await f.page.evaluate(url => window.playgroundUrls.revoked.includes(url!), previewUrl));
    const otherDownload = f.page.waitForEvent('download');
    await f.page.getByRole('button', { name: 'Download 480p MP4' }).click();
    const otherFile = await otherDownload;
    assert.equal(otherFile.suggestedFilename(), 'lumen-480p.mp4');
    assert.deepEqual(await readFile(await otherFile.path()), mp4);
    await f.page.getByRole('button', { name: 'Load 480p preview' }).click();
    await preview.waitFor();
    const secondUrl = await preview.getAttribute('src');
    await f.page.keyboard.press('Escape');
    await f.page.waitForFunction(url => window.playgroundUrls.revoked.includes(url!), secondUrl);
    assert.equal(reads().length, 2);
    assert.equal(reads()[1].path, `/v1/browser/media/${id}/renditions/480p`);
    assert.equal(await preview.count(), 0);
  } finally { await f.browser.close(); }
});

test('download without preview handles a backend 500 and retries on demand while another rendition is processing', { timeout: 30000 }, async () => {
  let downloads = 0;
  const f = await uiFixture({ full: true, status: () => {
    const status = renditionStatus();
    status.transcoding!.profiles[1] = {
      profile: '480p', outcome: 'processing', job_status: 'processing', skip_reason: null, current_output: null,
    };
    return status;
  }, rendition: () => ++downloads === 1 ? 500 : 200 });
  try {
    await openRenditions(f.page);
    await f.page.getByText('480p: processing', { exact: true }).waitFor();
    const download360 = f.page.getByRole('button', { name: 'Download 360p MP4' });
    await download360.click();
    await f.page.getByRole('alert').getByText(/could not serve this rendition \(HTTP 500\)/).waitFor();
    await f.page.waitForRequest(request => request.url() === `${origin}/v1/browser/media/${id}` && request.method() === 'GET');
    assert.equal(downloads, 1);
    assert.equal(await f.page.locator('video').count(), 0);

    const download = f.page.waitForEvent('download');
    await download360.click();
    const saved = await download;
    assert.equal(saved.suggestedFilename(), 'lumen-360p.mp4');
    assert.deepEqual(await readFile(await saved.path()), mp4);
    assert.equal(downloads, 2);
    assert.equal(await f.page.getByText('480p: processing', { exact: true }).count(), 1);
    assert.equal(f.calls.filter(call => call.method === 'POST').length, 1);
    assert.equal(f.calls.filter(call => call.method === 'PUT').length, 1);
  } finally { await f.browser.close(); }
});

test('switching profile cancels a stalled rendition and a session rejection clears output without replaying writes', { timeout: 30000 }, async () => {
  const held = deferred<number>();
  const fetching = deferred<void>();
  const f = await uiFixture({ full: true, status: renditionStatus, rendition: path => {
    if (path.endsWith('/360p')) { fetching.resolve(); return held.promise; }
    return 401;
  } });
  try {
    await openRenditions(f.page);
    await f.page.getByRole('button', { name: 'Load 360p preview' }).click();
    await fetching.promise;
    await f.page.getByLabel('Rendition to preview or download').selectOption('480p');
    await f.page.waitForFunction(url => window.abortedPlaygroundRequests.some(request => request.url === url),
      `${origin}/v1/browser/media/${id}/renditions/360p`);
    held.resolve(200);
    await f.page.getByRole('button', { name: 'Download 480p MP4' }).click();
    await f.page.getByText(/Your Clerk session has expired/).waitFor();
    assert.equal(await f.page.locator('video').count(), 0);
    assert.equal(await f.page.getByRole('heading', { name: 'Video results' }).count(), 0);
    assert.equal(f.calls.filter(call => call.method === 'POST').length, 1);
    assert.equal(f.calls.filter(call => call.method === 'PUT').length, 1);
    const urls = await f.page.evaluate(() => window.playgroundUrls);
    assert.equal(urls.created.length, 1); // Only the existing thumbnail was retrieved successfully.
    assert.deepEqual(urls.revoked, urls.created);
  } finally { held.resolve(200); await f.browser.close(); }
});
