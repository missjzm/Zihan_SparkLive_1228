import { memo } from 'react';
import type { DanmakuPosition, DanmakuSpeed } from '../../types/studio';

interface Props {
  dmPos: DanmakuPosition;
  dmSpeed: DanmakuSpeed;
}

export const EditorDanmakuOverlay = memo(function EditorDanmakuOverlay({ dmPos, dmSpeed }: Props) {
  const durationSec = dmSpeed === 'slow' ? 18 : dmSpeed === 'fast' ? 6.5 : 11;
  const duration = `${durationSec}s`;
  const lanes =
    dmPos === 'fullscreen'
      ? [
          { top: '14%', text: '🎉 新年快乐，蒸蒸日上！', color: 'text-white/90', ratio: 0 },
          { top: '30%', text: '✨ 期待今晚压轴特等奖！', color: 'text-amber-200', ratio: 0.2 },
          { top: '48%', text: '🚀 2027 团队再创新高！', color: 'text-white/85', ratio: 0.42 },
          { top: '66%', text: '💫 星燃现场氛围太燃了！', color: 'text-amber-100', ratio: 0.62 },
          { top: '82%', text: '🏆 祝大家好运连连！', color: 'text-white/85', ratio: 0.8 },
        ]
      : dmPos === 'top'
        ? [
            { top: '5%', text: '🎉 欢迎莅临活动现场 · 新年快乐！', color: 'text-white/95', ratio: 0 },
            { top: '12%', text: '✨ 期待今晚压轴特等奖揭晓！', color: 'text-amber-200', ratio: 0.35 },
          ]
        : dmPos === 'middle'
          ? [
              { top: '42%', text: '🔥 祝愿团队新年再创佳绩！', color: 'text-white/95', ratio: 0 },
              { top: '50%', text: '✨ 恭喜研发中心陈思远中奖！', color: 'text-amber-200', ratio: 0.35 },
            ]
          : [
              { top: '82%', text: '🎉 祝愿团队新年再创佳绩！', color: 'text-white/95', ratio: 0 },
              { top: '90%', text: '✨ 期待今晚特等奖揭晓 · 好运连连！', color: 'text-amber-200', ratio: 0.35 },
            ];

  return (
    <div
      style={{ containerType: 'inline-size' }}
      className="pointer-events-none absolute inset-0 z-[25] overflow-hidden"
    >
      {lanes.map((lane, idx) => (
        <div
          key={`${dmPos}-${dmSpeed}-${idx}`}
          style={{
            top: lane.top,
            animationDuration: duration,
            animationDelay: `${(durationSec * lane.ratio).toFixed(2)}s`,
          }}
          className={`animate-editor-danmaku absolute left-full whitespace-nowrap rounded-full bg-slate-950/80 px-3 py-0.5 text-[13px] font-medium shadow-xs ${lane.color}`}
        >
          {lane.text}
        </div>
      ))}
    </div>
  );
});
