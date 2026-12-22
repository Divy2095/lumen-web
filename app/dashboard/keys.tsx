import { useCallback, useState } from "react";
import { ArrowUpRight, Clock3, Copy, KeyRound, Plus, RotateCw, Search, ShieldOff } from "lucide-react";
import { Link } from "react-router";
import { Button } from "../ui/button";
import HoldButton from "../ui/react-bits/HoldButton";
import KeyReveal from "../ui/react-bits/KeyReveal";
import RubberSegment from "../ui/react-bits/RubberSegment";
import { Input } from "../ui/shadcn/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/shadcn/table";
import { DashboardError, type DashboardApi, type DashboardKey, type DashboardProject, type IssuedKey } from "./api";
import { message, useDashboardList, useDashboardWrite } from "./load";
import { Busy, PrimaryButton, WorkspaceCard, WorkspaceDialog, useCopyText } from "./ui";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const expiryWindow = 14 * 24 * 60 * 60 * 1000;
function dateLabel(date: string | null) {
  return date ? dateFormat.format(new Date(date)) : "Never";
}

// Use an existing authenticated media endpoint and keep both credentials as placeholders.
const requestCode = [
  'curl "$LUMEN_API_URL/v1/media" \\',
  '  -H "Authorization: Bearer $LUMEN_API_KEY" \\',
  "  -H 'Content-Type: application/json' \\",
  "  --data '{\"original_filename\":\"clip.mp4\",",
  '           "mime_type":"video/mp4",',
  '           "file_size_bytes":1048576}\'',
].join("\n");

function FirstRequest() {
  const { copy, status } = useCopyText();
  return <details className="workspace-quickstart">
    <summary>Make your first request</summary>
    <div className="workspace-quickstart-content">
      <p>Set <code>LUMEN_API_URL</code> to your API origin and <code>LUMEN_API_KEY</code> to a key from this project. Use the actual size of your MP4 in bytes.</p>
      <div className="workspace-code">
        <pre tabIndex={0} aria-label="Example media registration request"><code>{requestCode}</code></pre>
        <Button className="workspace-copy" variant="ghost" onClick={() => void copy(requestCode)}>
          <Copy size={15} aria-hidden="true" /> Copy
        </Button>
      </div>
      <p role="status" className="sr-only">{status}</p>
      <Link to="/docs/getting-started/first-upload/" className="workspace-help-link">First upload guide <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </div>
  </details>;
}

type KeyAction = { kind: "create" } | { kind: "rotate" | "revoke"; key: DashboardKey };

export function ProjectKeys({ project, api }: { project: DashboardProject; api: DashboardApi }) {
  const load = useCallback((signal: AbortSignal) => api.keys(project.id, signal), [api, project.id]);
  const keys = useDashboardList(load);
  const write = useDashboardWrite();
  const [filter, setFilter] = useState("active");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<KeyAction | null>(null);
  const [issued, setIssued] = useState<IssuedKey | null>(null);
  const [manualCopy, setManualCopy] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [actionError, setActionError] = useState("");
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState("");
  const ready = project.status === "active";

  function begin(next: KeyAction) {
    setActionError(""); setProblem(""); setNotice(""); setExpiry("");
    setName(next.kind === "rotate" ? next.key.name : "");
    setAction(next);
  }

  function failed(error: unknown) {
    if (error instanceof DashboardError && error.uncertain) {
      setAction(null); keys.refresh(); setProblem(error.message);
    } else {
      setActionError(message(error));
    }
  }

  function issue() {
    if (!action || action.kind === "revoke" || !name.trim()) return;
    setActionError("");
    const expiresAt = expiry ? `${expiry}T23:59:59Z` : undefined;
    void write.run(async signal => {
      const created = await api.issueKey(project.id, name.trim(), expiresAt, signal,
        action.kind === "rotate" ? action.key.id : undefined);
      setManualCopy(false);
      setIssued(created);
      setAction(null);
      setNotice(action.kind === "rotate"
        ? "Replacement created. Revoke the previous key after your application has switched."
        : "API key created.");
      keys.refresh();
    }, failed);
  }

  function revoke() {
    if (action?.kind !== "revoke") return;
    setActionError("");
    void write.run(async signal => {
      await api.revokeKey(project.id, action.key.id, signal);
      setAction(null);
      setNotice(`${action.key.name} was revoked. You can find it under All keys.`);
      keys.refresh();
    }, failed);
  }

  const deadline = Date.now() + expiryWindow;
  const active = keys.rows?.filter(key => key.status === "active");
  const expiring = active?.filter(key => key.expiresAt && Date.parse(key.expiresAt) <= deadline);
  const filtered = filter === "all" ? keys.rows : filter === "expiring" ? expiring : active;
  const query = search.trim().toLowerCase();
  const visible = filtered?.filter(key =>
    [key.name, key.keyPrefix, key.id].some(value => value.toLowerCase().includes(query)),
  ).sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));

  return <WorkspaceCard><section className="workspace-panel" aria-labelledby="api-keys-title">
    <div className="workspace-panel-heading">
      <div><h2 id="api-keys-title">API keys</h2><p>Credentials for this project’s media API.</p></div>
      {ready && <PrimaryButton onClick={() => begin({ kind: "create" })}>
        <Plus size={17} aria-hidden="true" /> Create key
      </PrimaryButton>}
    </div>
    {keys.rows && !keys.error && <dl className="workspace-key-summary" aria-label="Key summary">
      <div><dt>Active</dt><dd>{active?.length ?? 0}</dd></div>
      <div><dt>Expires within 14 days</dt><dd>{expiring?.length ?? 0}</dd></div>
      <div><dt>Revoked</dt><dd>{keys.rows.filter(key => key.status === "revoked").length}</dd></div>
    </dl>}
    <div className="workspace-panel-toolbar">
      <RubberSegment aria-label="Filter API keys" value={filter} size="md" radius={8}
        trackColor="var(--muted)" thumbColor="var(--accent)" activeTextColor="var(--on-accent)" textColor="var(--foreground)"
        items={[
          { value: "active", label: "Active" },
          { value: "expiring", label: "Expiring soon" },
          { value: "all", label: "All keys" },
        ]}
        onChange={setFilter} />
      {keys.loading && <Busy label="Loading API keys" />}
      {keys.rows && keys.rows.length > 0 && <label className="workspace-key-search">
        <span className="sr-only">Search API keys</span>
        <Search size={15} aria-hidden="true" />
        <Input type="search" placeholder="Search keys" value={search} onChange={event => setSearch(event.currentTarget.value)} />
      </label>}
    </div>
    {keys.error && <p className="workspace-error" role="alert">{keys.error} <Button onClick={keys.refresh}>Retry</Button></p>}
    {problem && <p className="workspace-error" role="alert">{problem}</p>}
    {notice && <p className="workspace-notice" role="status">{notice}</p>}
    {visible?.length === 0 && !keys.loading && !keys.error &&
      <div className="workspace-empty">
        <KeyRound size={22} aria-hidden="true" />
        <h3>{query ? "No matching keys" : filter === "all" ? "No API keys yet" :
          filter === "expiring" ? "No keys expiring soon" : "No active API keys"}</h3>
        {query ? <Button onClick={() => setSearch("")}>Clear search</Button> :
          filter === "expiring" ? <p>No active keys expire within the next 14 days.</p> :
          <p>{ready ? "Create a key to register video with the Lumen API." : "Existing keys for this project appear under All keys."}</p>}
      </div>}
    {visible && visible.length > 0 && <Table role="table" aria-label="Project API keys" scrollLabel="API key list" className="workspace-key-table">
      <TableHeader role="rowgroup"><TableRow role="row">
        <TableHead role="columnheader" scope="col">Key</TableHead><TableHead role="columnheader" scope="col">Status</TableHead>
        <TableHead role="columnheader" scope="col">Created</TableHead><TableHead role="columnheader" scope="col">Expires</TableHead>
        <TableHead role="columnheader" scope="col"><span className="sr-only">Actions</span></TableHead>
      </TableRow></TableHeader>
      <TableBody role="rowgroup">{visible.map(key => <TableRow key={key.id} role="row">
        <TableCell role="cell"><strong>{key.name}</strong><code>{key.keyPrefix}… <span>{key.id.slice(0, 8)}</span></code></TableCell>
        <TableCell role="cell"><span className="workspace-status" data-state={key.status}>{key.status}</span></TableCell>
        <TableCell role="cell"><span className="workspace-mobile-table-label" aria-hidden="true">Created</span>{dateLabel(key.createdAt)}</TableCell>
        <TableCell role="cell">
          <span className="workspace-mobile-table-label" aria-hidden="true">Expires</span>
          <span className="workspace-key-date">{dateLabel(key.expiresAt)}</span>
          {key.status === "active" && key.expiresAt && Date.parse(key.expiresAt) <= deadline &&
            <span className="workspace-expiry-chip"><Clock3 size={12} aria-hidden="true" /> Soon</span>}
        </TableCell>
        <TableCell role="cell"><div className="workspace-row-actions">
          {ready && key.status === "active" && <Button variant="ghost" onClick={() => begin({ kind: "rotate", key })} aria-label={`Rotate key ${key.name}`}>
            <RotateCw size={14} aria-hidden="true" /> Rotate
          </Button>}
          {key.status !== "revoked" && <Button variant="ghost" className="workspace-danger-text" onClick={() => begin({ kind: "revoke", key })} aria-label={`Revoke key ${key.name}`}>
            <ShieldOff size={15} aria-hidden="true" /> Revoke
          </Button>}
        </div></TableCell>
      </TableRow>)}</TableBody>
    </Table>}
    <FirstRequest />
    {action && <WorkspaceDialog
      title={action.kind === "create" ? "Create API key" : action.kind === "rotate" ? "Rotate API key" : "Revoke API key"}
      description={action.kind === "create"
        ? `Create a credential for ${project.name}.`
        : action.kind === "rotate"
          ? `Create a replacement for ${action.key.name} in ${project.name}. The previous key will stay active until expiry or revocation.`
          : `${action.key.name} in ${project.name} will stop authorizing requests immediately.`}
      close={() => setAction(null)} busy={write.busy}>
      {action.kind === "revoke" ? <>
        {actionError && <p className="workspace-error" role="alert">{actionError}</p>}
        <div className="workspace-dialog-actions">
          <Button onClick={() => setAction(null)} disabled={write.busy}>Cancel</Button>
          <HoldButton keyboardConfirm holdTime={1100} radius={8} waveAmplitude={3} glow={false}
            backgroundColor="var(--danger-action)" textColor="var(--on-danger)"
            fillColor="var(--danger-fill)" fillTextColor="var(--on-danger)"
            disabled={write.busy} onHold={revoke} doneLabel="Revoking…">
            Hold to revoke key
          </HoldButton>
        </div>
      </> : <form className="workspace-form" onSubmit={event => { event.preventDefault(); issue(); }}>
        <label htmlFor="key-name">Key name</label>
        <Input id="key-name" value={name} onChange={event => setName(event.currentTarget.value)} maxLength={100} required disabled={write.busy} />
        <label htmlFor="key-expiry">Expiration date <span>Optional</span></label>
        <Input id="key-expiry" type="date" value={expiry} onChange={event => setExpiry(event.currentTarget.value)}
          aria-describedby="key-expiry-hint" disabled={write.busy} />
        <p id="key-expiry-hint">Defaults to 90 days. A custom date ends at 23:59 UTC.</p>
        {actionError && <p className="workspace-error" role="alert">{actionError}</p>}
        <div className="workspace-dialog-actions">
          <Button onClick={() => setAction(null)} disabled={write.busy}>Cancel</Button>
          <PrimaryButton type="submit" disabled={write.busy || !name.trim()}>
            {write.busy ? "Saving…" : action.kind === "rotate" ? "Create replacement" : "Create key"}
          </PrimaryButton>
        </div>
      </form>}
    </WorkspaceDialog>}
    {issued && <WorkspaceDialog title="Save your API key" close={() => setIssued(null)}
      description={`Copy ${issued.name} for ${project.name} before closing this window. Lumen shows the full key only here.`}>
      <KeyReveal value={issued.secret} label="API key" mode="toggle" width={430} radius={10} prefix={0} suffix={0}
        background="var(--muted)" color="var(--foreground)" accent="var(--accent)" showIcon={false} hideAfter={20_000} stagger={11}
        onCopyError={() => setManualCopy(true)} />
      {manualCopy && <div className="workspace-form">
        <label htmlFor="manual-api-key">Copy manually</label>
        <Input id="manual-api-key" readOnly value={issued.secret} onFocus={event => event.currentTarget.select()} />
      </div>}
      <p className="workspace-key-expiry">Expires {dateLabel(issued.expiresAt)}.</p>
      <div className="workspace-dialog-actions"><PrimaryButton onClick={() => setIssued(null)}>Done</PrimaryButton></div>
    </WorkspaceDialog>}
  </section></WorkspaceCard>;
}
