import { apiOrigin, cancellable, type GetSessionToken } from "../product/playground-api";
import { validProjectId } from "./location";

export interface DashboardProject {
  id: string;
  name: string;
  status: "active" | "deletion_pending";
}

export interface DashboardKey {
  id: string;
  projectId: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  status: "active" | "expired" | "revoked";
}

export interface IssuedKey {
  id: string;
  projectId: string;
  name: string;
  expiresAt: string;
  secret: string;
}

export class DashboardError extends Error {
  readonly uncertain: boolean;
  constructor(message: string, uncertain = false) {
    super(message);
    this.uncertain = uncertain;
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid response");
  return value as Record<string, unknown>;
}

function project(value: unknown): DashboardProject {
  const { id, name, status } = record(value);
  if (!validProjectId(id) || typeof name !== "string" || (status !== "active" && status !== "deletion_pending")) {
    throw new Error("Invalid project");
  }
  return { id, name, status };
}

function timestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function key(value: unknown, expectedProject: string): DashboardKey {
  const { id, projectId, name, keyPrefix, createdAt, expiresAt, revokedAt, status } = record(value);
  if (!validProjectId(id) || projectId !== expectedProject || typeof name !== "string" ||
      typeof keyPrefix !== "string" || !timestamp(createdAt) ||
      !(expiresAt === null || timestamp(expiresAt)) || !(revokedAt === null || timestamp(revokedAt)) ||
      (status !== "active" && status !== "expired" && status !== "revoked")) {
    throw new Error("Invalid key metadata");
  }
  return { id, projectId, name, keyPrefix, createdAt, expiresAt, revokedAt, status };
}

function issuedKey(value: unknown, expectedProject: string): IssuedKey {
  const { id, projectId, name, expiresAt, secret } = record(value);
  if (!validProjectId(id) || projectId !== expectedProject || typeof name !== "string" ||
      !timestamp(expiresAt) || typeof secret !== "string" || !secret || /\s/.test(secret)) {
    throw new Error("Invalid issued key");
  }
  return { id, projectId, name, expiresAt, secret };
}

const projectPath = "/v1/browser/dashboard/projects";

function httpFailure(status: number, code: unknown, writing: boolean): DashboardError {
  if (status === 401 || status === 403) return new DashboardError("Your session could not be verified. Sign in again and retry.");
  if (status === 404) return new DashboardError("This project or key is unavailable. Refresh the dashboard.");
  if (status === 409) return new DashboardError("This project or key is no longer active. Refresh the list.");
  if (status === 400) return new DashboardError(code === "invalid_expiration"
    ? "Choose an expiration date in the future."
    : "Check the name and expiration date before trying again.");
  return new DashboardError(writing
    ? "Lumen could not confirm the change. Check the refreshed list before submitting again."
    : "Lumen could not load this list. Check that your local API is running and try again.", writing);
}

export class DashboardApi {
  private readonly rawOrigin: string | undefined;
  private readonly getToken: GetSessionToken;

  constructor(rawOrigin: string | undefined, getToken: GetSessionToken) {
    this.rawOrigin = rawOrigin;
    this.getToken = getToken;
  }

  private async request<T>(
    path: string, signal: AbortSignal, parse: (value: unknown) => T, method = "GET", body?: unknown,
  ): Promise<T> {
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
    const origin = apiOrigin(this.rawOrigin);
    let token: string | null;
    try {
      token = await cancellable(this.getToken({ skipCache: true }), bounded);
    } catch {
      signal.throwIfAborted();
      throw new DashboardError("Your session could not be verified. Sign in again and retry.");
    }
    if (!token) throw new DashboardError("Sign in again to continue.");
    try {
      const response = await fetch(`${origin}${path}`, {
        method, signal: bounded, credentials: "omit", redirect: "error", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok) {
        let code: unknown;
        try { code = record(await response.json()).error; } catch { /* Error bodies are optional. */ }
        throw httpFailure(response.status, code, method !== "GET");
      }
      const result = parse(await response.json());
      signal.throwIfAborted();
      return result;
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof DashboardError) throw error;
      throw httpFailure(500, undefined, method !== "GET");
    }
  }

  projects(signal: AbortSignal) {
    return this.request(projectPath, signal, (value) => {
      const { projects } = record(value);
      if (!Array.isArray(projects)) throw new Error("Invalid project list");
      return projects.map(project);
    });
  }

  createProject(name: string, signal: AbortSignal) {
    return this.request(projectPath, signal, project, "POST", { name });
  }

  renameProject(id: string, name: string, signal: AbortSignal) {
    return this.request(`${projectPath}/${encodeURIComponent(id)}`, signal, (value) => {
      const renamed = project(value);
      if (renamed.id !== id) throw new Error("Invalid project");
      return renamed;
    }, "PATCH", { name });
  }

  keys(id: string, signal: AbortSignal) {
    return this.request(this.keysPath(id), signal, (value) => {
      const { keys } = record(value);
      if (!Array.isArray(keys)) throw new Error("Invalid key list");
      return keys.map((entry) => key(entry, id));
    });
  }

  issueKey(id: string, name: string, expiresAt: string | undefined, signal: AbortSignal, predecessor?: string) {
    const path = predecessor ? `${this.keysPath(id)}/${encodeURIComponent(predecessor)}/rotate` : this.keysPath(id);
    return this.request(path, signal, (value) => issuedKey(value, id), "POST", { name, expiresAt });
  }

  revokeKey(id: string, keyId: string, signal: AbortSignal) {
    return this.request(`${this.keysPath(id)}/${encodeURIComponent(keyId)}/revoke`, signal, (value) => {
      const revoked = key(value, id);
      if (revoked.id !== keyId || revoked.status !== "revoked") throw new Error("Invalid revoked key");
      return revoked;
    }, "POST");
  }

  private keysPath(id: string) {
    return `${projectPath}/${encodeURIComponent(id)}/keys`;
  }
}
