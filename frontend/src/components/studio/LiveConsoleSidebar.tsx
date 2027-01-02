import React, { useState } from 'react';
import { Send, Sparkles, ExternalLink, Monitor, Pause, Play, Radio } from 'lucide-react';
import type { StudioStage } from '../../types/studio';
import { openIndependentScreenWindow } from '../../utils/screenSync';
import { HelpHint } from './HelpHint';
import { LiveDanmakuControlPanel } from './LiveDanmakuControlPanel';
import type { LiveConsoleWorkspaceProps } from './LiveConsoleWorkspace';

type NoticeProps = Pick<LiveConsoleWorkspaceProps, 'project' | 'onUpdateLiveState' | 'onBroadcastNotice'>;
type SidebarProps = NoticeProps & Pick<LiveConsoleWorkspaceProps, 'onToggleStageEnabled'> & {
  continuousStages: StudioStage[];
  danmakuVisible: boolean;
  getShortScreenName: (id: string) => string;
};

function NoticeForm({ project, onUpdateLiveState, onBroadcastNotice }: NoticeProps) {
  const [noticeText, setNoticeText] = useState('');
  const handleSendNotice = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noticeText.trim();
    if (!trimmed) return;
    onUpdateLiveState((prev) => ({
      ...prev,
      broadcastHistory: [trimmed, ...prev.broadcastHistory.slice(0, 4)],
    }));
    onBroadcastNotice?.(trimmed);
    setNoticeText('');
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
        全屏即时公告推送
      </div>
      <form onSubmit={handleSendNotice} className="mt-2.5 space-y-2">
        <textarea
          rows={2}
          value={noticeText}
          onChange={(e) => setNoticeText(e.target.value)}
          placeholder="输入公告内容，一键推送至所有在线大屏..."
          className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white"
        />
        <button
          type="submit"
          className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] text-[13px] font-semibold text-white transition hover:bg-[#4338CA]"
        >
          <Send className="h-3.5 w-3.5" />
          立即推送至大屏
        </button>
      </form>

      <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
        <div className="text-[13px] font-medium text-slate-400">最近推送记录</div>
        {project.liveState?.broadcastHistory.map((msg, i) => (
          <div
            key={`${msg}-${i}`}
            className="rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-[13px] leading-snug text-amber-950"
          >
            {msg}
          </div>
        ))}
      </div>
    </div>
  );
}

function OutputWindows({ project }: Pick<SidebarProps, 'project'>) {
  const subScreens = project.screens.filter((s) => s.role === 'sub');
  return (
    subScreens.length > 0 && <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="flex items-center justify-between whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
          <Monitor className="h-3.5 w-3.5 text-indigo-600" />
          副屏独立投屏窗口
        </span>
        <HelpHint
          align="right"
          text="点击「弹出投屏」将在新窗口打开对应副屏的纯净画面，可直接拖入侧屏显示器全屏播放。"
        />
      </div>
      <div className="mt-2.5 space-y-2">
        {subScreens.map((sc) => (
          <div
            key={sc.id}
            className="flex flex-nowrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2 text-[13px] whitespace-nowrap"
          >
            <span className="truncate font-semibold text-slate-800">{sc.name}</span>
            <button
              type="button"
              onClick={() => openIndependentScreenWindow(project.id, sc.id)}
              className="inline-flex h-7 w-[88px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-200 bg-white text-[13px] font-medium text-[#4F46E5] transition hover:bg-[#4F46E5] hover:text-white"
            >
              <ExternalLink className="h-3 w-3" />
              弹出投屏
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ContinuousStages({ continuousStages, onToggleStageEnabled, getShortScreenName }:
  Pick<SidebarProps, 'continuousStages' | 'onToggleStageEnabled' | 'getShortScreenName'>) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
          <Radio className="h-3.5 w-3.5 text-emerald-600" />
          副屏持续活动总控
        </span>
        <span className="text-[13px] text-emerald-700">全程实时开关</span>
      </div>

      <div
        className={`mt-3 space-y-2 ${
          continuousStages.length > 7 ? 'max-h-[450px] overflow-y-auto pr-1' : ''
        }`}
      >
        {continuousStages.length === 0 ? (
          <div className="py-4 text-center text-[13px] text-slate-400">
            暂无持续活动（如弹幕、荣耀榜）
          </div>
        ) : (
          continuousStages.map((st) => (
            <div
              key={st.uid}
              className={`rounded-xl border p-3 text-[13px] transition ${
                st.enabled
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-slate-200 bg-slate-50 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-slate-900">{st.name}</span>
                <button
                  type="button"
                  onClick={() => onToggleStageEnabled(st.uid, !st.enabled)}
                  className={`inline-flex h-6 w-[80px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md text-[13px] font-medium whitespace-nowrap transition ${
                    st.enabled
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  }`}
                >
                  {st.enabled ? (
                    <>
                      <Pause className="h-3 w-3" />
                      运行中
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" />
                      开启
                    </>
                  )}
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {st.assignedScreenIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[13px] text-slate-600 ring-1 ring-slate-200"
                  >
                    <Monitor className="h-2.5 w-2.5 text-emerald-600" />
                    {getShortScreenName(id)}
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function LiveConsoleSidebar({ project, continuousStages, danmakuVisible, getShortScreenName,
  onToggleStageEnabled, onUpdateLiveState, onBroadcastNotice }: SidebarProps) {
  return (
    <aside className="flex min-h-0 w-full shrink-0 flex-col space-y-4 overflow-y-auto border-t border-slate-200/90 bg-[#F8F9FC] p-4 lg:w-[340px] lg:border-t-0 lg:border-l">
      <LiveDanmakuControlPanel projectId={project.id} visible={danmakuVisible}
        onToggle={() => onUpdateLiveState((prev) => ({ ...prev, danmakuVisible: !danmakuVisible }))} />
      <OutputWindows project={project} />
      <ContinuousStages {...{ continuousStages, onToggleStageEnabled, getShortScreenName }} />
      <NoticeForm {...{ project, onUpdateLiveState, onBroadcastNotice }} />
    </aside>
  );
}
