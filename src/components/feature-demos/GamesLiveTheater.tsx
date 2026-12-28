import React, { useState, useEffect } from 'react';
import {
  Flame,
  Trophy,
  Zap,
  Gift,
  HelpCircle,
  Users,
  Coins,
  Dices,
  PackageOpen,
  Ticket,
  Crown,
  Vote,
  MessageSquareText,
  Mountain,
  Flag,
  Waves,
  Snowflake,
  Swords,
  Sparkles,
} from 'lucide-react';

const GAME_CATEGORIES = [
  {
    id: 'shake',
    category: '竞技摇一摇',
    summary: '全员摇动手机实时竞速，大屏毫秒刷新前十排行，瞬间推高全场氛围',
    games: [
      { name: '疯狂赛马', detail: '经典摇屏赛道竞速', badge: '人气首选', icon: Trophy },
      { name: '极速赛车', detail: '科技赛道漂移冲刺', badge: '科技感', icon: Flag },
      { name: '赛龙舟', detail: '团队分组协同划桨', badge: '团队对抗', icon: Waves },
      { name: '雪山攀岩', detail: '垂直冲顶速度比拼', badge: '视觉冲击', icon: Mountain },
      { name: '冰雪滑行', detail: '冬日盛典主题竞速', badge: '冬季年会', icon: Snowflake },
      { name: '红蓝拔河', detail: '双阵营全员对抗赛', badge: '破冰神器', icon: Swords },
    ],
  },
  {
    id: 'speed',
    category: '手速与红包',
    summary: '限时 30 秒高燃狂欢，现金红包与实物礼券齐落，全员零门槛参与',
    games: [
      { name: '全屏红包雨', detail: '现金红包与礼券齐落', badge: '高潮必备', icon: Flame },
      { name: '疯狂数钞票', detail: '限时滑动手速冲榜', badge: '趣味冲榜', icon: Coins },
      { name: '狂点抢好礼', detail: '高频连击累积积分', badge: '手速比拼', icon: Zap },
      { name: '天降福气球', detail: '点击接取好运彩蛋', badge: '喜庆暖场', icon: Sparkles },
    ],
  },
  {
    id: 'draw',
    category: '创意抽奖',
    summary: '覆盖 3D 巨幕到移动端个人抽卡，统一接入奖品库存与防重复规则',
    games: [
      { name: '3D 巨幕抽奖', detail: '全员头像星云汇聚', badge: '震撼压轴', icon: Crown },
      { name: '幸运大转盘', detail: '扇区与权重自由配', badge: '营销通用', icon: Dices },
      { name: '九宫格翻牌', detail: '移动端翻牌即揭晓', badge: '轻量互动', icon: Gift },
      { name: '惊喜开盲盒', detail: '限量隐藏款盲盒池', badge: '年轻潮流', icon: PackageOpen },
      { name: '金锤砸金蛋', detail: '喜庆破蛋揭晓好礼', badge: '庆典答谢', icon: Sparkles },
      { name: '趣味刮刮卡', detail: '指尖刮奖秒发券码', badge: '展会拉新', icon: Ticket },
    ],
  },
  {
    id: 'warmup',
    category: '暖场与答题',
    summary: '深度融入峰会、司庆与团建内容，让每一位参与者都有表达与竞答感',
    games: [
      { name: '3D 签到墙', detail: '头像拼合企业 Logo', badge: '开场仪式', icon: Users },
      { name: '知识抢答赛', detail: '限时答题准确率榜', badge: '企业文化', icon: HelpCircle },
      { name: '节目投票评比', detail: '大屏柱状图实时票选', badge: '晚会评审', icon: Vote },
      { name: '弹幕抽奖墙', detail: '祝福弹幕随机抽锦鲤', badge: '全员互动', icon: MessageSquareText },
    ],
  },
];

export const GamesLiveTheater: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [manual, setManual] = useState(false);
  const [animTick, setAnimTick] = useState(0);

  useEffect(() => {
    if (manual) return;
    const iv = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % GAME_CATEGORIES.length);
    }, 4500);
    return () => window.clearInterval(iv);
  }, [manual]);

  useEffect(() => {
    const t = window.setInterval(() => setAnimTick((n) => n + 1), 850);
    return () => window.clearInterval(t);
  }, []);

  const current = GAME_CATEGORIES[activeIdx];

  const raceScores = [
    { name: '陈思远 · 研发中心', pct: 84 + ((animTick * 5) % 14) },
    { name: '林知夏 · 产品设计', pct: 76 + ((animTick * 7) % 16) },
    { name: '周婉清 · 品牌市场', pct: 70 + ((animTick * 6) % 18) },
    { name: '陆明哲 · 算法架构', pct: 64 + ((animTick * 8) % 20) },
    { name: '沈佳宁 · 客户成功', pct: 58 + ((animTick * 4) % 18) },
  ].sort((a, b) => b.pct - a.pct);

  return (
    <div className="space-y-10">
      {/* Header + Category Switch */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
            <span className="font-mono text-amber-200">03.4</span>
            <span className="text-amber-300/60">·</span>
            <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
              海量互动小游戏
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            20+ 热门现场玩法，全员同步点燃高潮
          </h3>
          <p className="mt-3 text-sm text-purple-100/75">{current.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {GAME_CATEGORIES.map((group, idx) => {
            const selected = activeIdx === idx;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setManual(true);
                  setActiveIdx(idx);
                }}
                className={`cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition ${
                  selected
                    ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 font-semibold text-[#1B1028]'
                    : 'text-purple-200/65 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {group.category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Generous Live Theater | Clean Borderless Game Catalog */}
      <div className="grid items-center gap-10 border-t border-purple-200/12 pt-10 lg:grid-cols-12">
        {/* Live Big-Screen Theater */}
        <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-3xl border border-purple-200/18 bg-gradient-to-br from-[#231442] via-[#2E184E] to-[#411D3B] p-7 shadow-2xl lg:col-span-6">
          <div className="flex items-center justify-between text-xs text-amber-200">
            <span className="font-medium">大屏实况预览 · {current.category}</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              548 人同步竞技中
            </span>
          </div>

          {current.id === 'shake' && (
            <div className="my-auto space-y-4 py-4">
              {raceScores.map((r, i) => (
                <div key={r.name}>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="font-medium text-white">
                      <span
                        className={`mr-2 font-mono ${
                          i === 0 ? 'font-bold text-amber-300' : 'text-purple-200/65'
                        }`}
                      >
                        #{i + 1}
                      </span>
                      {r.name}
                    </span>
                    <span className="font-mono text-amber-200 tabular-nums">{r.pct}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-black/35">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        i === 0
                          ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 shadow-[0_0_12px_rgba(251,146,60,0.85)]'
                          : 'bg-purple-200/35'
                      }`}
                      style={{ width: `${r.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {current.id === 'speed' && (
            <div className="my-auto py-4 text-center">
              <div className="flex justify-center gap-4">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="flex h-20 w-13 flex-col items-center justify-center rounded-2xl border border-amber-300/50 bg-gradient-to-b from-rose-500/85 to-orange-500/85 shadow-xl transition-transform duration-500"
                    style={{
                      transform: `translateY(${(animTick + i) % 2 === 0 ? -9 : 9}px)`,
                    }}
                  >
                    <span className="text-sm font-bold text-amber-200">¥</span>
                    <span className="mt-1 text-[10px] text-white/90">福</span>
                  </div>
                ))}
              </div>
              <div className="mt-7 font-mono text-3xl font-semibold text-amber-200 tabular-nums">
                已抢出 {124 + (animTick % 28)} 份红包
              </div>
              <div className="mt-2 text-xs text-purple-100/80">
                实时手气王：林知夏 · ¥88.80（微信零钱自动直发）
              </div>
            </div>
          )}

          {current.id === 'draw' && (
            <div className="my-auto py-4 text-center">
              <div className="mx-auto grid max-w-[300px] grid-cols-3 gap-3">
                {['特等奖', '盲盒', '转盘', '金蛋', '翻牌', '刮卡', '一等奖', '彩蛋', '礼券'].map(
                  (cell, i) => {
                    const lit = animTick % 9 === i;
                    return (
                      <div
                        key={cell}
                        className={`rounded-xl py-3.5 text-xs font-semibold transition-all duration-300 ${
                          lit
                            ? 'scale-105 bg-gradient-to-br from-amber-300 to-orange-400 text-[#1B1028] shadow-lg shadow-orange-500/45'
                            : 'bg-white/[0.07] text-purple-100/80'
                        }`}
                      >
                        {cell}
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          )}

          {current.id === 'warmup' && (
            <div className="my-auto space-y-4 py-4">
              {[
                { label: '《星河乐队》开场秀', pct: 62 + (animTick % 5), votes: 342 },
                { label: '《研发脱口秀》', pct: 24, votes: 131 },
                { label: '《现代舞串烧》', pct: 14 - (animTick % 5), votes: 75 },
              ].map((v, idx) => (
                <div key={v.label}>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="font-medium text-white">{v.label}</span>
                    <span className="font-mono text-amber-200 tabular-nums">
                      {v.votes} 票 · {v.pct}%
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-black/35">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        idx === 0
                          ? 'bg-gradient-to-r from-amber-300 to-rose-400'
                          : 'bg-purple-300/35'
                      }`}
                      style={{ width: `${v.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-purple-200/65">
            <span>微信扫码直入，无需下载任何 App</span>
            <span className="text-amber-200/85">中奖结果自动落库</span>
          </div>
        </div>

        {/* Right: Clean Open Borderless Game List with Scenario Tags */}
        <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:col-span-6">
          {current.games.map((g) => {
            const Icon = g.icon;
            return (
              <div key={g.name} className="group flex items-start gap-4">
                <Icon className="mt-0.5 h-6 w-6 shrink-0 text-amber-300 transition duration-300 group-hover:scale-110" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-medium text-white">{g.name}</span>
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-amber-200/85">
                      {g.badge}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-purple-200/65">{g.detail}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Unified Architecture Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-purple-200/12 pt-6 text-xs text-purple-200/65">
        <span>全系 20 款标准化玩法模块 · 统一接入奖品库存管理、大屏视觉模板与三级数据归档</span>
        <span className="font-mono text-amber-200/85">按环节自由组合启用</span>
      </div>
    </div>
  );
};
