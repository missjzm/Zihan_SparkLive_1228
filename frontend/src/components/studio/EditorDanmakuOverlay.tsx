import { memo } from 'react';
import type { DanmakuPosition, DanmakuSpeed } from '../../types/studio';

interface Props {
  dmPos: DanmakuPosition;
  dmSpeed: DanmakuSpeed;
}

export const EditorDanmakuOverlay = memo(function EditorDanmakuOverlay({ dmPos, dmSpeed }: Props) {
  const duration = dmSpeed === 'slow' ? '24s' : dmSpeed === 'fast' ? '8s' : '14s';
  const lanes =
    dmPos === 'fullscreen'
      ? [
          { top: '14%', text: '🎉 新年快乐，蒸蒸日上！', color: 'text-white/90', delay: '0s' },
          { top: '30%', text: '✨ 期待今晚压轴特等奖！', color: 'text-amber-200', delay: '-4s' },
          { top: '48%', text: '🚀 2027 团队再创新高！', color: 'text-white/85', delay: '-2s' },
          { top: '66%', text: '💫 星燃现场氛围太燃了！', color: 'text-amber-100', delay: '-6s' },
          { top: '82%', text: '🏆 祝大家好运连连！', color: 'text-white/85', delay: '-3s' },
        ]
      : dmPos === 'top'
        ? [
            { top: '5%', text: '🎉 欢迎莅临活动现场 · 新年快乐！', color: 'text-white/95', delay: '0s' },
            { top: '12%', text: '✨ 期待今晚压轴特等奖揭晓！', color: 'text-amber-200', delay: '-5s' },
          ]
        : dmPos === 'middle'
          ? [
              { top: '42%', text: '🔥 祝愿团队新年再创佳绩！', color: 'text-white/95', delay: '0s' },
              { top: '50%', text: '✨ 恭喜研发中心陈思远中奖！', color: 'text-amber-200', delay: '-5s' },
            ]
          : [
              { top: '82%', text: '🎉 祝愿团队新年再创佳绩！', color: 'text-white/95', delay: '0s' },
              { top: '90%', text: '✨ 期待今晚特等奖揭晓 · 好运连连！', color: 'text-amber-200', delay: '-5s' },
            ];

  return (
    <div className="pointer-events-none absolute inset-0 z-[25] overflow-hidden">
      {lanes.map((lane, idx) => (
        <div
          key={`${dmPos}-${idx}`}
          style={{
            top: lane.top,
            animationDuration: duration,
            animationDelay: lane.delay,
          }}
          className={`animate-danmaku absolute left-0 whitespace-nowrap rounded-full bg-slate-950/80 px-3 py-0.5 text-[13px] font-medium shadow-xs ${lane.color}`}
        >
          {lane.text}
        </div>
      ))}
    </div>
  );
});
