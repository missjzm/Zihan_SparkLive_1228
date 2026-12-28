import type { GeneratedEventPlan, StructuredAiInput } from '../data/aiPlanner';
import type { ParticipantRecord, RosterJoinMode, ScanAuthMode, StudioProjectState } from '../types/studio';

type Env = { VITE_API_BASE_URL?: string; BASE_URL?: string };
const env = (import.meta as ImportMeta & { env: Env }).env;
const appBase = (env.BASE_URL || '/').replace(/\/$/, '');
const root = (env.VITE_API_BASE_URL?.replace(/\/$/, '')) ?? appBase;
export const apiUrl = (path: string) => `${root}/api${path}`;
export const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;
export const sourceId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : '请求失败，请稍后再试';

async function request(path: string, options?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), options);
  } catch {
    throw new ApiError('无法连接星燃服务，请检查网络和后端运行状态', 0);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = typeof body?.detail === 'string' ? body.detail : `请求失败（${response.status}）`;
    throw new ApiError(detail, response.status);
  }
  return response;
}

export async function json<T>(path: string, body?: unknown): Promise<T> {
  const res = await request(path, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return res.json();
}

export async function upload<T>(path: string, file: File): Promise<T> {
  const data = new FormData();
  data.append('file', file);
  return (await request(path, { method: 'POST', body: data })).json();
}

export async function download(path: string, filename: string) {
  const blob = await (await request(path)).blob();
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

export interface Workspace {
  projects: StudioProjectState[];
  activeId: string;
}

export async function workspaceRequest(save?: { data: Workspace; revision: string }) {
  const res = await request('/workspace', save && {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json', 'X-Source-Id': sourceId,
      'X-Workspace-Revision': save.revision,
    },
    body: JSON.stringify(save.data),
  });
  const data: Workspace = await res.json();
  return { data, revision: res.headers.get('X-Workspace-Revision')! };
}

export const getProject = (id: string) => json<StudioProjectState>(projectPath(id));
interface JoinInfo extends Pick<StudioProjectState, 'id' | 'title' | 'status'> {
  joinMode: RosterJoinMode;
  totalHeadcount: number;
  stageCount: number;
  requireNickname: boolean;
  authMode: ScanAuthMode;
  authLabel: string;
}

export const getJoinInfo = (id: string) => json<JoinInfo>(projectPath(id) + '?view=join');
export const generatePlan = (input: StructuredAiInput) =>
  json<GeneratedEventPlan>('/ai-planner/generate', input);

export function joinProject(id: string, data: {
  mode: RosterJoinMode;
  nickname?: string;
  joinCode?: string;
  authInput?: string;
  excelQuery?: string;
}) {
  return json<{ displayName: string; subtitle: string; joinedDate: string }>(
    `${projectPath(id)}/join`, data
  );
}

export function drawWinners(id: string, uid: string, rid: string, targetCount: number, candidateIds: string[]) {
  const path = `${projectPath(id)}/stages/${encodeURIComponent(uid)}/rounds/${encodeURIComponent(rid)}/draw`;
  return json<{ winners: ParticipantRecord[]; drawnAt: number }>(path, { targetCount, candidateIds });
}
