import { ParticipantRedPacketPanel } from './ParticipantRedPacketPanel';
import { ParticipantRacePanel } from './ParticipantRacePanel';
import { ParticipantGuessPanel } from './ParticipantGuessPanel';
import React, { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Sparkles,
  UserCheck,
  Users,
  AlertCircle,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { PROJECT_STATUS_META } from '../../types/studio';
import { useProject } from '../../services/useProject';
import { ParticipantDanmakuPanel } from './ParticipantDanmakuPanel';
import { errorText, getJoinInfo, joinProject, type Joined } from '../../services/apiClient';

interface ParticipantJoinViewProps {
  projectId: string;
}

export const ParticipantJoinView: React.FC<ParticipantJoinViewProps> = ({ projectId }) => {
  const { project, error } = useProject(projectId, getJoinInfo);
  const [submitting, setSubmitting] = useState(false);
  const [nickname, setNickname] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [authInput, setAuthInput] = useState('');
  const [excelQuery, setExcelQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const storageKey = 'sparklive.join.' + projectId;
  const [joinedInfo, setJoinedInfo] = useState<Joined | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    } catch {
      return null;
    }
  });

  const remember = (identity: Joined | null) => {
    setJoinedInfo(identity);
    try {
      if (identity) sessionStorage.setItem(storageKey, JSON.stringify(identity));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // Private browsers can block storage. The current visit still works.
    }
  };

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#1B1136] via-[#2F1950] to-[#4A203E] p-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-md">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-300" />
          <h1 className="mt-3 text-[18px] font-bold">{error || '正在加载活动…'}</h1>
          <p className="mt-1.5 text-[13px] text-purple-100/80">
            请确认活动访问链接是否完整，或在活动编排器中重新复制链接。
          </p>
        </div>
      </div>
    );
  }

  const { joinMode, totalHeadcount } = project;
  const statusMeta = PROJECT_STATUS_META[project.status];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      remember(await joinProject(projectId, {
        mode: joinMode, nickname, joinCode: joinCodeInput, authInput, excelQuery,
      }));
    } catch (err) {
      setErrorMsg(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#1B1136] via-[#2F1950] to-[#4A203E] p-4 text-white">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-white text-slate-900 shadow-2xl">
        {/* Top Banner */}
        <div className="bg-gradient-to-r from-[#342660] via-[#3F2E72] to-[#4A3378] px-6 py-5 text-white">
          <div className="flex items-center justify-between gap-2 whitespace-nowrap">
            <div className="flex items-center gap-2">
              <BrandLogo size="sm" showText={false} />
              <span className="text-[14px] font-semibold text-amber-200">星燃现场</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] font-medium ${statusMeta.headerPillClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
          </div>

          <h1 className="mt-3 text-[20px] font-bold leading-snug">{project.title}</h1>
          <div className="mt-2 flex items-center gap-2 text-[13px] text-purple-100/85">
            <Users className="h-4 w-4 text-amber-300" />
            <span>
              当前已有 <strong className="font-mono text-[15px] font-bold text-amber-300">{totalHeadcount}</strong> 人加入互动
            </span>
          </div>
        </div>

        {/* Body */}
        <div className={joinedInfo && (project.hasNumberGuess || project.hasHorseRace || project.hasRedPacket) ? "p-3" : "p-6"}>
          {joinedInfo ? (
            <div className="space-y-4 text-center">
              <div className="flex items-center justify-center gap-2">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                <div className="min-w-0 text-left">
                  <div className="truncate font-bold text-[#2B1F52]">欢迎您，{joinedInfo.displayName}</div>
                  <div className="text-xs text-emerald-700">{joinedInfo.subtitle}</div>
                </div>
              </div>
              <button className="text-xs font-semibold text-violet-700 underline underline-offset-4"
                onClick={() => {
                  remember(null);
                  setAuthInput('');
                  setExcelQuery('');
                  setNickname('');
                  setJoinCodeInput('');
                }}>
                重新核验 / 切换身份
              </button>
              {project.status === 'ended' ? <p>本场活动已结束</p> : (
                <InteractionTabs key={joinedInfo.participantId} project={project} identity={joinedInfo} />
              )}
            </div>
          ) : project.status === 'ended' ? (
            <div className="py-6 text-center">
              <Lock className="mx-auto h-9 w-9 text-slate-400" />
              <div className="mt-2.5 text-[15px] font-bold text-slate-800">本场活动已结束</div>
              <p className="mt-1 text-[13px] text-slate-500">感谢您的关注与参与。</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-[13px]">
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {joinMode === 'excel' ? (
                <div>
                  <label className="block font-semibold text-[#2B1F52]">
                    名单身份核验
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={excelQuery}
                    onChange={(e) => setExcelQuery(e.target.value)}
                    placeholder="输入您的姓名、工号/编号或手机号"
                    className="mt-1.5 h-10 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3.5 text-[14px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                  />
                  <p className="mt-1.5 text-[13px] text-slate-500">
                    本场活动仅限预设名单嘉宾参与，核验通过即可查看入场凭证。
                  </p>
                </div>
              ) : (
                <>
                  {joinMode === 'code' && (
                    <div>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                        <KeyRound className="h-4 w-4 text-sky-600" />
                        专属活动代码
                      </label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                        placeholder="请输入主办方提供的活动代码"
                        className="mt-1.5 h-10 w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3.5 font-mono text-[15px] font-bold tracking-widest text-slate-900 uppercase outline-none focus:border-sky-500 focus:bg-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-[#2B1F52]">
                      您的参与昵称{project.requireNickname ? '（必填）' : '（选填）'}
                    </label>
                    <input
                      type="text"
                      required={Boolean(project.requireNickname)}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder={
                        project.requireNickname
                          ? '请输入大屏展示昵称'
                          : '留空将自动生成嘉宾昵称'
                      }
                      className="mt-1.5 h-10 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3.5 text-[14px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                    />
                  </div>

                  {project.authMode === 'password' && (
                    <div>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                        <UserCheck className="h-4 w-4 text-violet-600" />
                        入场验证密码
                      </label>
                      <input
                        type="password"
                        required
                        value={authInput}
                        onChange={(e) => setAuthInput(e.target.value)}
                        placeholder="请输入活动入场密码"
                        className="mt-1.5 h-10 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3.5 text-[14px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                      />
                    </div>
                  )}

                  {project.authMode === 'field' && (
                    <div>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                        <UserCheck className="h-4 w-4 text-violet-600" />
                        身份核验：{project.authLabel}
                      </label>
                      <input
                        type="text"
                        required
                        value={authInput}
                        onChange={(e) => setAuthInput(e.target.value)}
                        placeholder={`请输入您的${project.authLabel}进行核验`}
                        className="mt-1.5 h-10 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3.5 text-[14px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                      />
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3F2E72] to-[#563A94] text-[14px] font-bold text-white shadow-md transition hover:brightness-110"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                {joinMode === 'excel' ? '核验并进入活动' : '立即加入活动'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

type Tab = 'red-packet' | 'race' | 'guess' | 'wall';
function InteractionTabs({ project, identity }: { project: Awaited<ReturnType<typeof getJoinInfo>>; identity: Joined }) {
  const tabs: { id: Tab; text: string }[] = [];
  if (project.hasRedPacket) tabs.push({ id: 'red-packet', text: '🧧 红包雨' });
  if (project.hasHorseRace) tabs.push({ id: 'race', text: '🏇 疯狂赛马' });
  if (project.hasNumberGuess) tabs.push({ id: 'guess', text: '🎯 数字竞猜' });
  if (project.danmakuEnabled) tabs.push({ id: 'wall', text: '💬 现场弹幕' });
  const [selected, choose] = useState<Tab>();
  if (!tabs.length) return <p className="text-sm text-slate-500">
    {identity.joinedDate} · 共 {project.stageCount} 个环节，请留意现场主屏幕提示。
  </p>;
  const active = [selected, project.activeGame, 'wall'].find(id => tabs.some(tab => tab.id === id)) ?? tabs[0].id;
  const props = { projectId: project.id, identity };
  return (
    <div className="space-y-3">
      {tabs.length > 1 && <nav className="flex flex-wrap rounded-2xl bg-violet-100/80 p-1 text-violet-900">
        {tabs.map(tab => <button key={tab.id} aria-pressed={active === tab.id} onClick={() => choose(tab.id)}
          className={`flex-1 whitespace-nowrap rounded-xl py-2.5 text-xs font-bold transition ${active === tab.id ? 'bg-white shadow-sm' : ''}`}>
          {tab.text}
          {project.activeGame === tab.id && <i className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />}
        </button>)}
      </nav>}
      {active === 'red-packet' && project.redPacketStageUid && (
        <ParticipantRedPacketPanel key={project.redPacketStageUid} {...props} uid={project.redPacketStageUid} />
      )}
      {project.hasHorseRace && <div hidden={active !== 'race'}><ParticipantRacePanel {...props} visible={active === 'race'} /></div>}
      {project.hasNumberGuess && <div hidden={active !== 'guess'}><ParticipantGuessPanel {...props} /></div>}
      {project.danmakuEnabled && <div hidden={active !== 'wall'}>
        <ParticipantDanmakuPanel {...props} audit={project.danmakuAuditMode} />
      </div>}
    </div>
  );
}
