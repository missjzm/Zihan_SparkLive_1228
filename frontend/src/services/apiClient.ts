import type { GeneratedEventPlan, StructuredAiInput } from '../data/aiPlanner';
import type { RaceEntry, RaceStageRuntimeState, GuessPhase, GuessStageRuntimeState, GuessSubmissionRecord, DanmakuAuditMode, ParticipantRecord, RosterJoinMode, ScanAuthMode, StudioProjectState } from '../types/studio';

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
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Source-Id': sourceId }, body: JSON.stringify(body),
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
  danmakuEnabled: boolean;
  hasNumberGuess: boolean;
  hasHorseRace: boolean;
  activeGame: 'race' | 'guess' | null;
  danmakuAuditMode: DanmakuAuditMode;
}

export const getJoinInfo = (id: string) => json<JoinInfo>(projectPath(id) + '?view=join');
export const generatePlan = (input: StructuredAiInput) =>
  json<GeneratedEventPlan>('/ai-planner/generate', input);

export interface Joined {
  displayName: string;
  subtitle: string;
  joinedDate: string;
  participantId?: string;
  avatarColor?: string;
}

export function joinProject(id: string, data: {
  mode: RosterJoinMode;
  nickname?: string;
  joinCode?: string;
  authInput?: string;
  excelQuery?: string;
}) {
  return json<Joined>(
    `${projectPath(id)}/join`, data
  );
}

export async function drawWinners(id: string, uid: string, rid: string, targetCount: number, candidateIds: string[]) {
  const path = `${projectPath(id)}/stages/${encodeURIComponent(uid)}/rounds/${encodeURIComponent(rid)}/draw`;
  const response = await request(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Source-Id': sourceId },
    body: JSON.stringify({ targetCount, candidateIds }),
  });
  const result: { winners: ParticipantRecord[]; drawnAt: number } = await response.json();
  return { ...result, revision: response.headers.get('X-Workspace-Revision')! };
}

export async function saveWorkspace(base: Awaited<ReturnType<typeof workspaceRequest>>, data: Workspace) {
  let { revision } = base;
  const previous = new Map(base.data.projects.map((p) => [p.id, p]));
  const changed = data.projects.filter((p) => previous.get(p.id) !== p);
  const structural = data.projects.length !== previous.size || changed.some((p) => !previous.has(p.id));
  if (structural || changed.length > 1) return workspaceRequest({ data, revision });

  const headers = () => ({
    'Content-Type': 'application/json', 'X-Source-Id': sourceId, 'X-Workspace-Revision': revision,
  });
  let projects = data.projects;
  if (changed.length) {
    const project = changed[0];
    const response = await request(projectPath(project.id), {
      method: 'PUT', headers: headers(), body: JSON.stringify(project),
    });
    revision = response.headers.get('X-Workspace-Revision')!;
    const saved: StudioProjectState = await response.json();
    projects = projects.map((p) => p === project ? { ...project, updatedAt: saved.updatedAt } : p);
  }
  if (data.activeId !== base.data.activeId) {
    const response = await request('/workspace/active', {
      method: 'POST', headers: headers(), body: JSON.stringify({ activeId: data.activeId }),
    });
    revision = response.headers.get('X-Workspace-Revision')!;
  }
  return { data: { projects, activeId: data.activeId }, revision };
}

export interface DanmakuMessage {
  id: string;
  projectId: string;
  senderId: string;
  senderName: string;
  avatarText: string;
  avatarColor: string;
  content: string;
  color: string;
  role: 'participant' | 'host';
  status: 'approved' | 'pending';
  pinned: boolean;
  createdAt: number;
}

export type ModerationAction = 'approve' | 'reject' | 'pin' | 'unpin' | 'delete';
export interface DanmakuHistory {
  items: DanmakuMessage[];
  pinned: DanmakuMessage | null;
  stats: { total: number; approved: number; pending: number };
  auditMode: DanmakuAuditMode;
  enabled: boolean;
}

const danmakuPath = (id: string) => projectPath(id) + '/danmaku';
export const getDanmaku = (id: string, status: DanmakuMessage['status'] | 'all' = 'approved', limit = 80) =>
  json<DanmakuHistory>(danmakuPath(id) + '?status=' + status + '&limit=' + limit);

type Submission = Pick<DanmakuMessage, 'content'> & Partial<Pick<DanmakuMessage,
  'senderName' | 'senderId' | 'avatarText' | 'avatarColor' | 'color' | 'role'>>;
export const sendDanmaku = (id: string, data: Submission) =>
  json<{ message: DanmakuMessage; auditMode: DanmakuAuditMode }>(danmakuPath(id), data);
export const moderateDanmaku = (id: string, mid: string, action: ModerationAction) =>
  json(danmakuPath(id) + '/' + encodeURIComponent(mid) + '/moderate', { action });
export const clearDanmaku = (id: string) =>
  request(danmakuPath(id), { method: 'DELETE', headers: { 'X-Source-Id': sourceId } });

export type GuessFeedItem = Pick<DanmakuMessage,
  'id' | 'senderName' | 'avatarText' | 'avatarColor' | 'createdAt'>;

export interface GuessSnapshot {
  serverNow?: number;
  hasStage: true;
  updatedAt: number;
  isCurrentStage: boolean;
  stageUid: string;
  stageName: string;
  prizeName: string;
  phase: GuessPhase;
  endsAt: number | null;
  countdownSec: number;
  allowDecimal: boolean;
  maxDigitsPerPlayer: number;
  winnerCount: number;
  totalSubmissions: number;
  uniquePlayers: number;
  mySubmissions: number[];
  recentFeed: GuessFeedItem[];
  bars?: number[];
  targetNumber?: number;
  revealedWinners?: GuessSubmissionRecord[];
}

export type GuessAction = 'start' | 'close' | 'reveal' | 'reset';
const guessPath = (id: string, uid: string) => projectPath(id) + '/guess/' + encodeURIComponent(uid);
export const getGuessStage = (id: string, uid: string) =>
  json<GuessSnapshot>(guessPath(id, uid) + '?view=stage');
export const getActiveGuess = (id: string, sender: string) =>
  json<GuessSnapshot | { hasStage: false }>(guessPath(id, 'active') + '?sender_id=' + encodeURIComponent(sender));

export async function controlGuess(id: string, uid: string, action: GuessAction) {
  const response = await request(guessPath(id, uid) + '/' + action, {
    method: 'POST', headers: { 'X-Source-Id': sourceId },
  });
  const result: { updatedAt: number; guessState: GuessStageRuntimeState; snapshot: GuessSnapshot } =
    await response.json();
  return { ...result, revision: response.headers.get('X-Workspace-Revision')! };
}

export const submitGuess = (id: string, uid: string, senderId: string, identity: Joined, value: number) =>
  json<{ submission: GuessFeedItem & { senderId: string; value: number }; mySubmissions: number[]; remainingAttempts: number }>(
    guessPath(id, uid) + '/submit',
    { senderId, senderName: identity.displayName, avatarText: Array.from(identity.displayName)[0],
      avatarColor: identity.avatarColor, value },
  );

export interface RaceBoard {
  leaderboard: RaceEntry[];
  totalRacers: number;
  totalShakes: number;
  leaderName: string;
}

export interface RacePersonal {
  myEntry: RaceEntry | null;
  myRank: number | null;
  gapToFirst: number | null;
}

export interface RaceSnapshot extends RaceStageRuntimeState, RaceBoard, RacePersonal {
  hasStage: true;
  stageUid: string;
  stageName: string;
  isCurrentStage: boolean;
  updatedAt: number;
  serverNow: number;
}

export type RaceAction = 'start' | 'finish' | 'reset';
const racePath = (id: string, uid: string) => projectPath(id) + '/race/' + encodeURIComponent(uid);
export const getRace = (id: string, uid: string | null, sender = '') =>
  json<RaceSnapshot | { hasStage: false }>(racePath(id, uid ?? 'active') + '?sender_id=' + encodeURIComponent(sender));

export async function controlRace(id: string, uid: string, action: RaceAction) {
  const response = await request(racePath(id, uid) + '/' + action, {
    method: 'POST', headers: { 'X-Source-Id': sourceId },
  });
  const data: { updatedAt: number; raceState: RaceStageRuntimeState; snapshot: RaceSnapshot } = await response.json();
  return { ...data, revision: response.headers.get('X-Workspace-Revision')! };
}

export function sendShakes(id: string, uid: string, identity: Joined, delta: number, goAt: number, expectedScore: number) {
  return json<RacePersonal & { acceptedDelta: number; serverNow: number; goAt: number }>(
    racePath(id, uid) + '/shake', {
      senderId: identity.participantId, senderName: identity.displayName,
      avatarText: Array.from(identity.displayName)[0], avatarColor: identity.avatarColor, delta, goAt, expectedScore,
    },
  );
}
