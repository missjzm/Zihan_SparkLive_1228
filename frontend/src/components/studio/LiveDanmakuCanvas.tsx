import { createContext, memo, useContext, type ComponentProps, type ReactNode } from 'react';
import { isRedPacketStage } from '../../types/studio';
import { useDanmaku } from '../../services/useDanmaku';
import { buildQrMatrix } from '../../utils/joinQr';
import { LiveDanmakuStageOverlay } from './LiveDanmakuStageOverlay';
import { ScreenCanvasRenderer } from './ScreenCanvasRenderer';

const Context = createContext<ReturnType<typeof useDanmaku> | null>(null);
export function LiveDanmakuProvider({ projectId, moderator, children }: {
  projectId: string;
  moderator?: boolean;
  children: ReactNode;
}) {
  const feed = useDanmaku(projectId, moderator);
  return <Context.Provider value={feed}>{children}</Context.Provider>;
}

export function useLiveDanmaku() {
  const feed = useContext(Context);
  if (!feed) throw new Error('需要弹幕数据源');
  return feed;
}

export const JoinCode = memo(function JoinCode({ id }: { id: string }) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('join', id);
  const matrix = buildQrMatrix(url.toString());
  if (!matrix.length) return <span className="text-white">请使用活动链接加入</span>;
  const size = matrix.length + 8;
  const path = matrix.flatMap((row, y) => row.map((dark, x) =>
    dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''
  )).join('');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-[94%] max-w-full shrink-0 bg-white"
      aria-label="扫码签到" shapeRendering="crispEdges">
      <path d={path} fill="#140b2c" />
    </svg>
  );
});

// Subscribe at the two live slots so incoming messages leave the QR, game and canvas layers untouched.
function LiveDanmakuList({ rows }: { rows: number }) {
  const { approved } = useLiveDanmaku();
  return (
    <div className="flex h-full flex-col gap-1 overflow-hidden rounded-lg border border-white/20 bg-slate-950/70 px-3 py-1 text-white">
      {!approved.length && <span className="m-auto text-sm">扫码发送弹幕 · 实时上大屏 ✨</span>}
      {approved.slice(0, rows).map((item) => (
        <div key={item.id} className="flex items-center gap-2 text-[15px]">
          <span className="max-w-32 truncate text-sm text-violet-200">{item.senderName}</span>
          <span className="truncate font-semibold" style={{ color: item.color }}>{item.content}</span>
        </div>
      ))}
    </div>
  );
}

type Props = ComponentProps<typeof ScreenCanvasRenderer> & { projectId: string };

function LiveOverlay({ config }: Pick<Props, 'config'>) {
  const { approved, ready } = useLiveDanmaku();
  if (!ready && !approved.length) return null;
  const footer = config.widgets.some((w) => w.type === 'danmaku' && w.visible && !w.removed);
  return (
    <LiveDanmakuStageOverlay key={config.aspect} messages={approved} footer={footer}
      position={config.danmakuPosition ?? 'bottom'} speed={config.danmakuSpeed ?? 'normal'} />
  );
}

export function LiveDanmakuCanvas({ projectId, ...props }: Props) {
  if (props.stage?.enabled && isRedPacketStage(props.stage) && props.liveStageContent) {
    return <div className="grid w-full overflow-hidden bg-rose-950 text-amber-100"
      style={{ aspectRatio: props.config.aspect === '32:9' ? '32/9' : '16/9' }}>
      {props.liveStageContent}
    </div>;
  }
  return (
    <ScreenCanvasRenderer {...props} joinCode={<JoinCode id={projectId} />}
      liveDanmaku={(rows) => <LiveDanmakuList rows={rows} />}
      overlay={props.config.danmakuEnabled && <LiveOverlay config={props.config} />}
    />
  );
}
