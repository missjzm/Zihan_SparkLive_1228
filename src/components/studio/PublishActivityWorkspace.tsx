import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  QrCode,
  Copy,
  Check,
  Download,
  ExternalLink,
  Link2,
  RotateCcw,
  UserPlus,
  Users,
  KeyRound,
} from 'lucide-react';
import {
  RosterJoinMode,
  StudioProjectState,
  WeChatJoinedParticipant,
} from '../../types/studio';
import { HelpHint } from './HelpHint';

interface PublishActivityWorkspaceProps {
  project: StudioProjectState;
  onSimulateWeChatJoin: (participant: WeChatJoinedParticipant) => void;
  onPublish: () => void;
  onReturnToEdit: () => void;
  onOpenRoster: () => void;
}

const JOIN_MODE_LABEL: Record<RosterJoinMode, string> = {
  excel: '模板上传',
  wechat: '微信扫码进入',
  code: '活动码进入',
  both: '模板 + 微信扫码',
};

const MOCK_NICKNAMES = ['逐光者', '阿澈', 'Momo_Wu', '北辰', '知予', '陆离'];
const MOCK_COLORS = ['bg-emerald-500', 'bg-sky-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500'];

/** Deterministic 21×21 QR-style matrix generated from seed so each activity has a unique QR code */
function buildQrMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const isBorder = x === 0 || x === 6 || y === 0 || y === 6;
        const isCore = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = isBorder || isCore;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTopLeft = x < 8 && y < 8;
      const inTopRight = x >= size - 8 && y < 8;
      const inBottomLeft = x < 8 && y >= size - 8;
      if (inTopLeft || inTopRight || inBottomLeft || x === 6 || y === 6) continue;
      h ^= (x * 37 + y * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[y][x] = (Math.abs(h) % 10) < 5;
    }
  }
  return grid;
}

export const PublishActivityWorkspace: React.FC<PublishActivityWorkspaceProps> = ({
  project,
  onSimulateWeChatJoin,
  onPublish,
  onReturnToEdit,
  onOpenRoster,
}) => {
  const qrSvgRef = useRef<SVGSVGElement>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [simTip, setSimTip] = useState<string | null>(null);
  const [downloadTip, setDownloadTip] = useState(false);

  const wechatMembers = project.roster.wechatMembers ?? [];
  const joinMode: RosterJoinMode =
    project.roster.joinMode ?? (project.roster.scanJoinConfig?.enabled ? 'both' : 'excel');
  const eventJoinCode = project.roster.eventJoinCode || 'XR2027';

  const totalHeadcount =
    joinMode === 'excel'
      ? project.roster.members.length
      : joinMode === 'wechat' || joinMode === 'code'
        ? wechatMembers.length
        : project.roster.members.length + wechatMembers.length;

  const accessUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'http://127.0.0.1:5173';
    return `${origin}/?join=${encodeURIComponent(project.id)}`;
  }, [project.id]);

  const qrMatrix = useMemo(() => buildQrMatrix(accessUrl), [accessUrl]);

  const handleCopyLink = () => {
    try {
      void navigator.clipboard?.writeText(accessUrl);
    } catch {
      // ignore clipboard errors
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopyCode = () => {
    try {
      void navigator.clipboard?.writeText(eventJoinCode);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDownloadQr = () => {
    const svg = qrSvgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const size = 720;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size + 96;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 40, 32, size - 80, size - 80);

      ctx.fillStyle = '#2B1F52';
      ctx.font = 'bold 28px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(project.title, canvas.width / 2, size - 4);

      ctx.fillStyle = '#64748B';
      ctx.font = '20px "Microsoft YaHei", sans-serif';
      ctx.fillText('微信扫码立即参与活动', canvas.width / 2, size + 36);

      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `星燃现场_${project.title.replace(/[\\/:*?"<>|]/g, '_')}_二维码.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadTip(true);
      window.setTimeout(() => setDownloadTip(false), 2000);
    };
    img.src = url;
  };

  const handleSimulateJoin = () => {
    const today = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const dateStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const idx = wechatMembers.length;
    const nickname = MOCK_NICKNAMES[idx % MOCK_NICKNAMES.length];
    const mockUser: WeChatJoinedParticipant = {
      id: `wx-${Date.now().toString(36)}`,
      nickname: `${nickname}_${idx + 1}`,
      avatarText: nickname[0] || '微',
      avatarColor: MOCK_COLORS[idx % MOCK_COLORS.length],
      openId: `o${Math.random().toString(36).slice(2, 6).toUpperCase()}****${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      joinedDate: dateStr,
      answers: {},
    };
    onSimulateWeChatJoin(mockUser);
    setSimTip(`已模拟「${mockUser.nickname}」扫码加入`);
    window.setTimeout(() => setSimTip(null), 2600);
  };

  const statusText =
    project.status === 'live'
      ? '已发布 · 进行中'
      : project.status === 'ended'
        ? '已结束'
        : '准备中 · 待发布';

  const cellSize = 8;
  const padModules = 2;
  const viewBoxSize = (21 + padModules * 2) * cellSize;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-9">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header */}
        <div className="flex flex-nowrap items-center justify-between gap-4 border-b border-violet-300/50 pb-3.5 whitespace-nowrap">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] font-bold tracking-tight leading-tight text-[#2B1F52]">
              发布活动
            </h1>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[13px] font-semibold ${
                project.status === 'live'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              {statusText}
            </span>
            <HelpHint
              align="left"
              text="发布后可下载二维码海报或复制访问链接分发给参与者；如需修改人员或节目单可点击「退回编辑」。"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {project.status === 'live' && (
              <button
                type="button"
                onClick={onReturnToEdit}
                className="inline-flex h-9 w-[128px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 text-[13px] font-semibold whitespace-nowrap text-amber-900 transition hover:bg-amber-100"
              >
                <RotateCcw className="h-4 w-4" />
                退回编辑
              </button>
            )}
            <button
              type="button"
              onClick={onPublish}
              className="inline-flex h-9 w-[128px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-[13px] font-bold whitespace-nowrap text-slate-950 shadow-sm transition hover:brightness-105"
            >
              <Sparkles className="h-4 w-4" />
              {project.status === 'live' ? '重新发布' : '立即发布'}
            </button>
          </div>
        </div>

        {/* Simulation Feedback Banner */}
        {simTip && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-900">
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-600" />
              {simTip}，已同步至「人员管理」
            </span>
            <button
              type="button"
              onClick={onOpenRoster}
              className="cursor-pointer font-semibold text-emerald-800 underline"
            >
              去查看
            </button>
          </div>
        )}

        {/* Main Clean 2-Column Publish Hub: Left QR Code + Download | Right Access Link + Readiness */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 1. LEFT: Generated QR Code + Download */}
          <section className="flex flex-col items-center rounded-2xl border border-violet-200/90 bg-white p-6 text-center shadow-2xs lg:col-span-5">
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#3F2E72] text-white">
                  <QrCode className="h-4 w-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[#2B1F52]">活动二维码</h2>
              </div>
              <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[13px] font-medium text-violet-900">
                {JOIN_MODE_LABEL[joinMode]}
              </span>
            </div>

            <div className="mt-5 rounded-2xl border-2 border-violet-200 bg-white p-4 shadow-sm">
              <svg
                ref={qrSvgRef}
                viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
                width={208}
                height={208}
                xmlns="http://www.w3.org/2000/svg"
                className="h-52 w-52"
                aria-label={`${project.title} 二维码`}
              >
                <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" rx="10" />
                {qrMatrix.map((row, y) =>
                  row.map((dark, x) =>
                    dark ? (
                      <rect
                        key={`${x}-${y}`}
                        x={(x + padModules) * cellSize}
                        y={(y + padModules) * cellSize}
                        width={cellSize}
                        height={cellSize}
                        rx="1.2"
                        fill={
                          (x < 7 && y < 7) || (x >= 14 && y < 7) || (x < 7 && y >= 14)
                            ? '#3F2E72'
                            : '#1E1B4B'
                        }
                      />
                    ) : null
                  )
                )}
              </svg>
            </div>

            <div className="mt-3 max-w-full truncate text-[15px] font-bold text-slate-900">
              {project.title}
            </div>
            <div className="mt-1 text-[13px] text-slate-500">微信扫一扫或保存图片打印展示</div>

            <div className="mt-5 flex w-full items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white shadow-xs transition hover:bg-[#32235D]"
              >
                {downloadTip ? <Check className="h-4 w-4 text-amber-300" /> : <Download className="h-4 w-4 text-amber-300" />}
                {downloadTip ? '已下载 PNG' : '下载二维码'}
              </button>

              <button
                type="button"
                onClick={handleSimulateJoin}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-[13px] font-semibold whitespace-nowrap text-emerald-900 transition hover:bg-emerald-600 hover:text-white"
              >
                <UserPlus className="h-4 w-4" />
                模拟扫码加入
              </button>
            </div>
          </section>

          {/* 2. RIGHT: Generated Access Link + Event Code + Readiness */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* Access Link Card */}
            <section className="rounded-2xl border border-violet-200/90 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
                  <Link2 className="h-4 w-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[#2B1F52]">访问链接</h2>
              </div>
              <p className="mt-1.5 text-[13px] text-slate-600">
                可直接发送至微信群、邮件或嵌入企业系统，参与者点击即可进入本场活动。
              </p>

              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-violet-200 bg-[#FAF9FE] px-4 py-3">
                <input
                  type="text"
                  readOnly
                  value={accessUrl}
                  aria-label="活动访问链接"
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 bg-transparent font-mono text-[14px] font-medium text-slate-800 outline-none"
                />
              </div>

              <div className="mt-3.5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex h-10 w-[132px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-600 text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-sky-700"
                >
                  {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedLink ? '已复制链接' : '复制链接'}
                </button>

                <a
                  href={accessUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-[132px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-white text-[13px] font-semibold whitespace-nowrap text-sky-900 transition hover:bg-sky-50"
                >
                  <ExternalLink className="h-4 w-4" />
                  打开链接
                </a>
              </div>
            </section>

            {/* Event Code Card (shown when joinMode === 'code') */}
            {joinMode === 'code' && (
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-sky-50/50 p-5 shadow-2xs">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
                    <KeyRound className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-[13px] font-semibold text-sky-900">专属活动代码</div>
                    <div className="font-mono text-[22px] font-bold tracking-[0.18em] text-sky-950">
                      {eventJoinCode}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-600 text-[13px] font-semibold text-white transition hover:bg-sky-700"
                >
                  {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedCode ? '已复制' : '复制活动码'}
                </button>
              </section>
            )}

            {/* Compact Publish Readiness Summary */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: '当前总人数', val: totalHeadcount, unit: '人', color: 'text-[#2B1F52]' },
                { label: '主副屏环节', val: project.stages.length, unit: '项', color: 'text-violet-700' },
                { label: '屏幕总数', val: project.screens.length, unit: '块', color: 'text-emerald-700' },
                { label: '全局奖品库', val: project.prizePool.length, unit: '档', color: 'text-amber-700' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-violet-200/80 bg-white px-4 py-3 shadow-2xs"
                >
                  <div className="text-[13px] text-slate-500">{item.label}</div>
                  <div className="mt-1 flex items-baseline gap-1 font-mono">
                    <span className={`text-[20px] font-bold ${item.color}`}>{item.val}</span>
                    <span className="text-[13px] text-slate-500">{item.unit}</span>
                  </div>
                </div>
              ))}
            </section>

            {/* Quick link back to roster */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={onOpenRoster}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-4 text-[13px] font-medium text-[#2B1F52] transition hover:bg-violet-50"
              >
                <Users className="h-4 w-4 text-[#3F2E72]" />
                前往人员管理查看名单
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
