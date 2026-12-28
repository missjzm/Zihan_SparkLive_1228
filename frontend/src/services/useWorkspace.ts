import { useCallback, useEffect, useRef, useState } from 'react';
import { clearPlanHandoff, readPlanHandoff, type StudioProjectState } from '../types/studio';
import { subscribeScreenSync } from '../utils/screenSync';
import { ApiError, errorText, workspaceRequest, type Workspace } from './apiClient';

type Snapshot = Awaited<ReturnType<typeof workspaceRequest>>;
type Update = (previous: Workspace) => Workspace;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Reapply only local edits over a newer server snapshot. Arrays are single editor values.
function mergeValue(base: unknown, local: unknown, remote: unknown): unknown {
  if (base === local) return remote;
  if (isRecord(base) && isRecord(local) && isRecord(remote)) {
    const result = { ...remote };
    for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
      if (!(key in local)) delete result[key];
      else result[key] = mergeValue(base[key], local[key], remote[key]);
    }
    return result;
  }
  return JSON.stringify(base) === JSON.stringify(local) ? remote : local;
}

function rebase(base: Workspace, local: Workspace, remote: Workspace): Workspace {
  if (base === local) return remote;
  const previous = new Map(base.projects.map((p) => [p.id, p]));
  const edits = new Map(local.projects.map((p) => [p.id, p]));
  const projects: StudioProjectState[] = [];
  for (const project of remote.projects) {
    const old = previous.get(project.id);
    const edited = edits.get(project.id);
    if (!old) projects.push(project);
    else if (edited) projects.push(mergeValue(old, edited, project) as StudioProjectState);
    edits.delete(project.id);
  }
  for (const project of edits.values()) {
    if (!previous.has(project.id)) projects.unshift(project);
  }
  const active = base.activeId === local.activeId ? remote.activeId : local.activeId;
  return { projects, activeId: projects.some((p) => p.id === active) ? active : projects[0]?.id ?? '' };
}

export function useWorkspace() {
  const [workspace, render] = useState<Workspace | null>(null);
  const [warning, setWarning] = useState('');
  const hydratedFromServerRef = useRef(false);
  const server = useRef<Snapshot | null>(null);
  const local = useRef<Workspace | null>(null);
  const handoff = useRef('');
  const queue = useRef(Promise.resolve());

  const update = useCallback((edit: Update, committed = false) => {
    if (!local.current || !server.current) return;
    const next = edit(local.current);
    // A /draw response is already committed. Reflect it without scheduling a new PUT.
    if (committed) {
      const base = server.current.data;
      server.current.data = local.current === base ? next : edit(base);
    }
    local.current = next;
    render(local.current);
  }, []);

  const sync = useCallback((save: boolean) => {
    const task = queue.current.then(async () => {
      const base = server.current;
      const data = local.current;
      if (save && (!hydratedFromServerRef.current || !data || !base || base.data === data)) return;
      const pending = save && base && data ? { data, revision: base.revision } : undefined;
      let next: Snapshot;
      let conflict = false;
      try {
        next = await workspaceRequest(pending);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 409 && pending)) throw err;
        next = await workspaceRequest();
        conflict = true;
      }
      if (!save && base?.revision === next.revision) return;
      const original = pending && !conflict ? pending.data : base?.data;
      const merged = original && local.current ? rebase(original, local.current, next.data) : next.data;
      server.current = next;
      local.current = merged;
      render(merged);
      setWarning('');
      if (!hydratedFromServerRef.current) {
        hydratedFromServerRef.current = true;
        const project = readPlanHandoff();
        if (project) {
          handoff.current = project.id;
          update((w) => ({
            projects: w.projects.some((p) => p.id === project.id) ? w.projects : [project, ...w.projects],
            activeId: project.id,
          }));
        }
      }
      if (handoff.current && next.data.projects.some((p) => p.id === handoff.current)) {
        clearPlanHandoff(handoff.current);
        handoff.current = '';
      }
      if (conflict && merged !== next.data) {
        throw new Error('工作区有并发更新，已合并，正在重新保存');
      }
    });
    queue.current = task.catch((err) => setWarning(errorText(err)));
    return task;
  }, [update]);

  const flush = useCallback(() => sync(true), [sync]);

  const isDirty = useCallback(() => Boolean(local.current && local.current !== server.current?.data), []);
  useWorkspaceEvents(sync, isDirty);

  useEffect(() => {
    if (!hydratedFromServerRef.current || workspace === server.current?.data) return;
    const timer = window.setTimeout(() => void flush(), 180);
    return () => window.clearTimeout(timer);
  }, [workspace, flush]);

  return { workspace, update, flush, warning, retry: () => sync(isDirty()) };
}

function useWorkspaceEvents(sync: (save: boolean) => Promise<void>, isDirty: () => boolean) {
  useEffect(() => {
    const reload = () => { void sync(false); };
    reload();
    const close = subscribeScreenSync((msg) => {
      if (msg.type === 'PROJECT_UPDATED') reload();
    }, reload);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (isDirty()) {
        event.preventDefault();
        event.returnValue = '';
        void sync(true);
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      close();
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [sync, isDirty]);
}
