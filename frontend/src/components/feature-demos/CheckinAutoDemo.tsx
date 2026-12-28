import React, { useState, useEffect } from 'react';
import { FileSpreadsheet, ShieldAlert, CheckCircle2, QrCode, Smartphone } from 'lucide-react';
import { AutoCursor } from '../AutoCursor';

const ROSTER_POOL = [
  { name: '林知夏', empNo: 'XR-0102', phone: '138****8421', dept: '产品设计部', tag: '正式员工', hue: 'from-amber-300 to-orange-400' },
  { name: '陈思远', empNo: 'XR-0118', phone: '139****3190', dept: '研发中心', tag: '核心研发', hue: 'from-orange-300 to-rose-400' },
  { name: '周婉清', empNo: 'XR-0135', phone: '136****9054', dept: '品牌市场部', tag: 'VIP 嘉宾', hue: 'from-rose-300 to-fuchsia-400' },
  { name: '陆明哲', empNo: 'XR-0149', phone: '137****6728', dept: '算法架构组', tag: '核心研发', hue: 'from-amber-200 to-rose-400' },
  { name: '沈佳宁', empNo: 'XR-0162', phone: '135****4419', dept: '客户成功部', tag: '正式员工', hue: 'from-fuchsia-300 to-purple-400' },
  { name: '顾承宇', empNo: 'XR-0174', phone: '138****2276', dept: '云原生部', tag: '核心研发', hue: 'from-amber-300 to-pink-400' },
  { name: '许诺言', empNo: 'XR-0188', phone: '139****5503', dept: '战略运营部', tag: 'VIP 嘉宾', hue: 'from-orange-300 to-amber-400' },
  { name: '唐景行', empNo: 'XR-0205', phone: '137****1184', dept: '解决方案部', tag: '正式员工', hue: 'from-rose-300 to-orange-400' },
];

export const CheckinAutoDemo: React.FC = () => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 1800);
    return () => window.clearInterval(iv);
  }, []);

  const filterStep = Math.floor(tick / 2) % 3;
  const liveCount = 488 + (tick % 18);
  const ratio = ((liveCount / 548) * 100).toFixed(1);
  const litCells = 22 + (tick % 10); // out of 32 avatar cells

  const visibleRows = Array.from(
    { length: 6 },
    (_, i) => ROSTER_POOL[(tick + i) % ROSTER_POOL.length]
  );

  const cursorPos = [
    { x: 58, y: 8, label: '查看全部已签到' },
    { x: 74, y: 8, label: '筛选 VIP 嘉宾组' },
    { x: 88, y: 8, label: '筛选核心研发组' },
  ][filterStep];

  return (
    <div className="space-y-10">
      {/* Top Macro Stats Bar */}
      <div className="grid items-end gap-8 border-b border-purple-200/14 pb-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
            <span className="font-mono text-amber-200">03.3</span>
            <span className="text-amber-300/60">·</span>
            <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
              人员和签到管理
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            千人名单秒级导入，入场与分组精准可控
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-6 lg:col-span-6 lg:text-right">
          <div>
            <div className="font-mono text-3xl font-semibold text-white tabular-nums sm:text-4xl">
              20,000
            </div>
            <div className="mt-1.5 text-xs text-purple-200/60">单活动导入上限</div>
          </div>
          <div>
            <div className="font-mono text-3xl font-semibold text-amber-300 tabular-nums sm:text-4xl">
              {liveCount}
            </div>
            <div className="mt-1.5 text-xs text-purple-200/60">实时扫码已签到</div>
          </div>
          <div>
            <div className="font-mono text-3xl font-semibold text-white tabular-nums sm:text-4xl">
              {ratio}%
            </div>
            <div className="mt-1.5 text-xs text-purple-200/60">实时到场签到率</div>
          </div>
        </div>
      </div>

      {/* Middle Balanced Workspace: Left 8x4 Avatar Convergence Wall + QR | Right 6-Row Verified Feed */}
      <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
        <AutoCursor x={cursorPos.x} y={cursorPos.y} clicking={tick % 2 === 0} label={cursorPos.label} />

        {/* Left: Avatar Matrix + Mini Scan Card */}
        <div className="space-y-5 lg:col-span-5">
          <div className="flex items-center justify-between text-xs text-purple-100/80">
            <span className="font-medium text-white">大屏实时头像汇聚墙</span>
            <span className="font-mono text-amber-200">{liveCount} / 548</span>
          </div>

          <div className="grid grid-cols-8 gap-2.5">
            {Array.from({ length: 32 }, (_, idx) => {
              const active = idx < litCells;
              const person = ROSTER_POOL[idx % ROSTER_POOL.length];
              const isNewest = idx === litCells - 1;
              return (
                <div
                  key={idx}
                  className={`flex aspect-square items-center justify-center rounded-full text-[11px] font-semibold transition-all duration-500 ${
                    active
                      ? `bg-gradient-to-br ${person.hue} text-[#1B1028] ${
                          isNewest
                            ? 'scale-110 ring-2 ring-amber-200 shadow-[0_0_18px_rgba(251,146,60,0.95)]'
                            : 'opacity-90'
                        }`
                      : 'border border-dashed border-purple-200/18 bg-white/[0.02] text-transparent'
                  }`}
                >
                  {person.name.slice(0, 1)}
                </div>
              );
            })}
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 transition-all duration-500"
              style={{ width: `${ratio}%` }}
            />
          </div>

          {/* Crisp Mini QR Check-in Preview */}
          <div className="flex items-center justify-between rounded-2xl border border-purple-200/14 bg-white/[0.04] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1B1028]">
                <QrCode className="h-6 w-6" />
              </span>
              <div>
                <div className="text-xs font-medium text-white">微信扫码 · 1 秒完成身份核验</div>
                <div className="mt-0.5 text-[11px] text-purple-200/65">
                  支持导入名单校验 / 口令入场 / 公开扫码三种准入模式
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 6-Row Live Verified Roster Stream */}
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-purple-100/80">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              大屏展示自动脱敏手机号
            </span>
            <div className="flex items-center gap-1.5 text-[11px]">
              {['全部已签到', 'VIP 嘉宾', '核心研发'].map((lbl, i) => (
                <span
                  key={lbl}
                  className={`rounded-full px-3 py-1 transition ${
                    filterStep === i
                      ? 'bg-orange-400/22 font-medium text-amber-200 ring-1 ring-amber-300/40'
                      : 'text-purple-200/50'
                  }`}
                >
                  {lbl}
                </span>
              ))}
            </div>
          </div>

          <div className="divide-y divide-purple-200/10">
            {visibleRows.map((row, idx) => (
              <div
                key={`${row.empNo}-${idx}`}
                className={`grid grid-cols-12 items-center py-3 text-xs transition-all duration-500 ${
                  idx === 0
                    ? 'rounded-xl bg-white/[0.045] px-3 text-white'
                    : 'px-3 text-purple-100/75'
                }`}
              >
                <div className="col-span-4 flex items-center gap-2.5 font-medium">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${row.hue} text-[11px] font-semibold text-[#1B1028]`}
                  >
                    {row.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate">{row.name}</div>
                    <div className="font-mono text-[10px] text-purple-200/50">{row.phone}</div>
                  </div>
                </div>
                <div className="col-span-3 truncate text-purple-200/75">{row.dept}</div>
                <div className="col-span-2">
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-amber-200/85">
                    {row.tag}
                  </span>
                </div>
                <div className="col-span-3 text-right font-mono text-[11px] text-emerald-300">
                  {idx === 0 ? '刚刚扫码' : '已核验'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Open 3-Column Governance Highlights */}
      <div className="grid gap-6 border-t border-purple-200/12 pt-7 text-xs sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-medium text-white">Excel 批量导入与纠错</div>
            <div className="mt-1 text-purple-200/65">自动按工号/手机号去重，格式异常行一键导出修正。</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-medium text-white">黑白名单与分组过滤</div>
            <div className="mt-1 text-purple-200/65">支持限定部门专场或隔离特定人员，规则全程留痕。</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-medium text-white">单人身份唯一绑定</div>
            <div className="mt-1 text-purple-200/65">防多设备重复刷次数，保障竞猜与开奖公平公正。</div>
          </div>
        </div>
      </div>
    </div>
  );
};
