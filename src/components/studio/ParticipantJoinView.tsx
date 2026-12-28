import React, { useMemo, useState } from 'react';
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
import {
  PROJECT_STATUS_META,
  RosterJoinMode,
  WeChatJoinedParticipant,
  createDefaultScanJoinConfig,
  getProjectTotalHeadcount,
  loadStudioWorkspace,
  saveStudioWorkspace,
} from '../../types/studio';

interface ParticipantJoinViewProps {
  projectId: string;
}

const AVATAR_COLORS = [
  'bg-emerald-500',
  'bg-sky-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-rose-500',
];

function todayDateOnly(): string {
  const d = new Date();
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const ParticipantJoinView: React.FC<ParticipantJoinViewProps> = ({ projectId }) => {
  const [workspace, setWorkspace] = useState(() => loadStudioWorkspace());
  const project = useMemo(
    () => workspace.projects.find((p) => p.id === projectId) ?? null,
    [workspace.projects, projectId]
  );

  const [nickname, setNickname] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [authInput, setAuthInput] = useState('');
  const [excelQuery, setExcelQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [joinedInfo, setJoinedInfo] = useState<{
    displayName: string;
    subtitle: string;
    joinedDate: string;
  } | null>(null);

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#1B1136] via-[#2F1950] to-[#4A203E] p-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-md">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-300" />
          <h1 className="mt-3 text-[18px] font-bold">未找到该活动</h1>
          <p className="mt-1.5 text-[13px] text-purple-100/80">
            请确认活动访问链接是否完整，或在活动编排器中重新复制链接。
          </p>
        </div>
      </div>
    );
  }

  const scanConfig = project.roster.scanJoinConfig ?? createDefaultScanJoinConfig();
  const joinMode: RosterJoinMode =
    project.roster.joinMode ?? (scanConfig.enabled ? 'both' : 'excel');
  const eventJoinCode = (project.roster.eventJoinCode || 'XR2027').trim().toUpperCase();
  const statusMeta = PROJECT_STATUS_META[project.status];
  const authField = project.roster.fields.find((f) => f.key === scanConfig.authFieldKey);
  const totalHeadcount = getProjectTotalHeadcount(project);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (project.status === 'ended') {
      setErrorMsg('本场活动已结束，无法继续签到加入');
      return;
    }

    // Mode 1: Pure Excel Whitelist Check-in
    if (joinMode === 'excel') {
      const q = excelQuery.trim().toLowerCase();
      if (!q) {
        setErrorMsg('请输入您的姓名、编号或手机号进行名单核验');
        return;
      }
      const matched = project.roster.members.find((m) =>
        Object.values(m.values).some((v) => v.trim().toLowerCase() === q)
      );
      if (!matched) {
        setErrorMsg('未在预设名单中匹配到您的信息，请联系活动主办方核实');
        return;
      }
      const primaryName =
        matched.values.name || matched.values[project.roster.fields[0]?.key] || '特邀嘉宾';
      setJoinedInfo({
        displayName: primaryName,
        subtitle: matched.values.department
          ? `${matched.values.department} · 名单核验通过`
          : '预设名单核验通过',
        joinedDate: todayDateOnly(),
      });
      return;
    }

    // Mode 2 / 3 / 4: WeChat Scan / Event Code / Both
    if (joinMode === 'code') {
      if (joinCodeInput.trim().toUpperCase() !== eventJoinCode) {
        setErrorMsg('活动代码不正确，请核对后重新输入');
        return;
      }
    }

    if (scanConfig.requireNickname && !nickname.trim()) {
      setErrorMsg('本场活动要求填写参与昵称');
      return;
    }

    if (scanConfig.authMode === 'password') {
      const expected = (scanConfig.authPassword || '').trim();
      if (expected && authInput.trim() !== expected) {
        setErrorMsg('身份认证密码不正确，请重试');
        return;
      }
    } else if (scanConfig.authMode === 'field') {
      const fieldKey = scanConfig.authFieldKey || 'empNo';
      const val = authInput.trim().toLowerCase();
      if (!val) {
        setErrorMsg(`请输入您的「${authField?.label || '认证字段'}」完成身份核验`);
        return;
      }
      const existsInTemplate = project.roster.members.some(
        (m) => (m.values[fieldKey] || '').trim().toLowerCase() === val
      );
      if (!existsInTemplate) {
        setErrorMsg(`未在名单中找到对应的「${authField?.label || '认证字段'}」记录`);
        return;
      }
    }

    // Persist new joined participant into localStorage so Studio updates automatically
    const latest = loadStudioWorkspace();
    const targetProj = latest.projects.find((p) => p.id === project.id);
    if (!targetProj) return;

    const existingWx = targetProj.roster.wechatMembers ?? [];
    const idx = existingWx.length;
    const finalName = nickname.trim() || `现场嘉宾_${idx + 1}`;
    const joinedDate = todayDateOnly();

    const newParticipant: WeChatJoinedParticipant = {
      id: `wx-${Date.now().toString(36)}`,
      nickname: finalName,
      avatarText: finalName[0] || '微',
      avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
      openId: `o${Math.random().toString(36).slice(2, 6).toUpperCase()}****${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      joinedDate,
      answers: authInput.trim() ? { auth: authInput.trim() } : {},
    };

    const nextProjects = latest.projects.map((p) => {
      if (p.id !== project.id) return p;
      const nextWechat = [newParticipant, ...(p.roster.wechatMembers ?? [])];
      return {
        ...p,
        updatedAt: Date.now(),
        expectedHeadcount: p.roster.members.length + nextWechat.length,
        roster: {
          ...p.roster,
          wechatMembers: nextWechat,
        },
      };
    });

    saveStudioWorkspace(nextProjects, latest.activeId);
    setWorkspace({ projects: nextProjects, activeId: latest.activeId });
    setJoinedInfo({
      displayName: finalName,
      subtitle: joinMode === 'code' ? `活动码 ${eventJoinCode} 验证通过` : '已成功加入现场互动奖池',
      joinedDate,
    });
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
        <div className="p-6">
          {joinedInfo ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <div className="text-[18px] font-bold text-[#2B1F52]">
                  欢迎您，{joinedInfo.displayName}
                </div>
                <div className="mt-1 text-[13px] text-emerald-700">{joinedInfo.subtitle}</div>
              </div>

              <div className="rounded-xl border border-violet-100 bg-[#FAF9FE] p-4 text-left text-[13px] text-slate-600">
                <div className="flex items-center justify-between py-1">
                  <span>签到日期</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {joinedInfo.joinedDate}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span>参与环节数</span>
                  <span className="font-mono text-[15px] font-bold text-[#2B1F52]">
                    {project.stages.filter((s) => s.enabled).length}
                  </span>
                </div>
              </div>

              <p className="text-[13px] text-slate-500">
                请留意现场主屏幕开奖与互动提示，祝您好运！
              </p>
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
                      您的参与昵称{scanConfig.requireNickname ? '（必填）' : '（选填）'}
                    </label>
                    <input
                      type="text"
                      required={Boolean(scanConfig.requireNickname)}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder={
                        scanConfig.requireNickname
                          ? '请输入大屏展示昵称'
                          : '留空将自动生成嘉宾昵称'
                      }
                      className="mt-1.5 h-10 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3.5 text-[14px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                    />
                  </div>

                  {scanConfig.authMode === 'password' && (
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

                  {scanConfig.authMode === 'field' && (
                    <div>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                        <UserCheck className="h-4 w-4 text-violet-600" />
                        身份核验：{authField?.label || '编号'}
                      </label>
                      <input
                        type="text"
                        required
                        value={authInput}
                        onChange={(e) => setAuthInput(e.target.value)}
                        placeholder={`请输入您的${authField?.label || '编号'}进行核验`}
                        className="mt-1.5 h-10 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3.5 text-[14px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                      />
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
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
