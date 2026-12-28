import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  QrCode,
  Award,
  Clock,
  Bell,
  Users,
  Trophy,
  Gift,
  Trash2,
  Lock,
  Image as ImageIcon,
} from 'lucide-react';
import {
  ScreenConfig,
  ScreenWidget,
  StudioStage,
  STUDIO_THEMES,
} from '../../types/studio';

export interface CanvasContextMenuPayload {
  clientX: number;
  clientY: number;
  xPct: number;
  yPct: number;
  widgetId: string | null;
}

interface ScreenCanvasRendererProps {
  config: ScreenConfig;
  stage: StudioStage | null;
  interactive?: boolean;
  selectedWidgetId?: string | null;
  onSelectWidget?: (id: string | null) => void;
  onUpdateWidget?: (id: string, patch: Partial<ScreenWidget>) => void;
  onDeleteWidget?: (id: string) => void;
  onCanvasContextMenu?: (payload: CanvasContextMenuPayload) => void;
  /** Optional live interactive content rendered INSIDE the `stage` widget (preserves exact canvas layout & style). */
  liveStageContent?: React.ReactNode;
  /** Optional real-time winners list rendered INSIDE any visible `winners` widget. */
  liveWinners?: Array<{ name: string; prize: string }>;
  /** Edge-to-edge projection mode without rounded corners or outer shadow. */
  borderless?: boolean;
}

const HEATMAP_BARS = [18, 28, 42, 56, 74, 100, 74, 56, 42, 28, 18];

const DEFAULT_DANMAKU_TEXT =
  '🎉 祝愿团队新年再创佳绩！|✨ 恭喜研发中心陈思远中奖！|🔥 期待压轴特等奖揭晓';

function renderStagePlaceholder(
  stage: StudioStage | null,
  widget: ScreenWidget,
  renderEditable: (
    field: 'text' | 'subtext',
    value: string,
    className: string,
    placeholder?: string
  ) => React.ReactNode
) {
  const play = stage?.play || '滚动暂停';
  const name = widget.text || stage?.name || '压轴特等奖抽取';
  const prize = stage?.prizeLevel || '特等奖';
  const quota = stage?.quota ?? 3;

  if (/签到/.test(play)) {
    return (
      <div className="flex h-full flex-col items-center justify-between text-center">
        <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/80">
          <Users className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          {renderEditable('text', name, 'text-[13px] font-medium text-white/80', '活动标题')}
        </div>
        <div className="my-auto grid grid-cols-6 gap-2 py-2">
          {['林', '陈', '周', '陆', '沈', '顾', '许', '唐', '苏', '赵', '吴', '郑'].map((ch, i) => (
            <div
              key={i}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-[13px] font-medium text-white"
            >
              {ch}
            </div>
          ))}
        </div>
        {renderEditable(
          'subtext',
          widget.subtext || `已入场 128 人 · 关联奖品：${prize}（${quota} 份）`,
          'text-[13px] text-white/65',
          '底部说明文案'
        )}
      </div>
    );
  }

  if (/竞猜/.test(play)) {
    const targetLabel = stage?.settings?.guessTargetNumber || '618';
    const maxDigits = stage?.settings?.guessMaxDigitsPerPlayer ?? 1;
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-center justify-between gap-2 text-[13px] text-white/80">
          {renderEditable('text', name, 'truncate text-[13px] text-white/80', '活动标题')}
          <span className="shrink-0 font-mono text-amber-300">目标数字：{targetLabel}</span>
        </div>
        <div className="my-auto flex h-24 items-end gap-1.5 px-2 pt-3">
          {HEATMAP_BARS.map((h, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-sm ${
                i === 5 ? 'bg-amber-300' : 'bg-white/25'
              }`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <div className="text-center">
          {renderEditable(
            'subtext',
            widget.subtext || `每人最多可填 ${maxDigits} 个数字 · 最接近前 ${quota} 人获奖`,
            'text-[13px] text-white/65',
            '底部说明文案'
          )}
        </div>
      </div>
    );
  }

  if (/摇一摇|拔河|赛车|红包|答题|投票/.test(play)) {
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-center justify-between gap-2 text-[13px] text-white/80">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            {renderEditable('text', name, 'truncate text-[13px] text-white/80', '活动标题')}
          </span>
          <span className="shrink-0 text-white/60">实时排行</span>
        </div>
        <div className="my-auto space-y-2.5 py-2">
          {[
            { label: '01 陈思远', pct: 88 },
            { label: '02 林知夏', pct: 74 },
            { label: '03 周婉清', pct: 62 },
          ].map((row, idx) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-[13px] text-white/85">
                <span>{row.label}</span>
                <span className="font-mono text-white/65">{row.pct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/12">
                <div
                  className={`h-full rounded-full ${idx === 0 ? 'bg-amber-300' : 'bg-white/45'}`}
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="text-center">
          {renderEditable(
            'subtext',
            widget.subtext || `本轮奖品：${prize} · 共 ${quota} 份`,
            'text-[13px] text-white/65',
            '底部说明文案'
          )}
        </div>
      </div>
    );
  }

  // Default: Lottery stage
  return (
    <div className="flex h-full flex-col items-center justify-between text-center">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[13px] text-white/75">
          <Gift className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          {renderEditable('text', name, 'text-[13px] text-white/75', '活动标题')}
        </div>
        <div className="mt-1 text-xl font-semibold text-white">
          {prize} · {quota} 人
        </div>
      </div>

      <div className="my-auto grid w-full grid-cols-3 gap-2.5 py-2">
        {[
          { short: '林', name: '林知夏', dept: '产品部' },
          { short: '陈', name: '陈思远', dept: '研发部' },
          { short: '周', name: '周婉清', dept: '市场部' },
        ].map((person) => (
          <div
            key={person.name}
            className="flex flex-col items-center rounded-lg border border-white/15 bg-white/[0.08] py-2.5"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-300/90 text-[13px] font-semibold text-slate-900">
              {person.short}
            </div>
            <div className="mt-1.5 text-[13px] font-medium text-white">{person.name}</div>
            <div className="text-[13px] text-white/60">{person.dept}</div>
          </div>
        ))}
      </div>

      <div className="rounded-md bg-white/15 px-3.5 py-1 text-[13px] text-white/90">
        {renderEditable('subtext', widget.subtext || `${play}主舞台区域`, 'text-[13px] text-white/90', '底部提示语')}
      </div>
    </div>
  );
}

export const ScreenCanvasRenderer: React.FC<ScreenCanvasRendererProps> = ({
  config,
  stage,
  interactive = false,
  selectedWidgetId = null,
  onSelectWidget,
  onUpdateWidget,
  onDeleteWidget,
  onCanvasContextMenu,
  liveStageContent,
  liveWinners,
  borderless = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [editingField, setEditingField] = useState<{
    id: string;
    field: 'text' | 'subtext' | 'label';
  } | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const theme = STUDIO_THEMES.find((t) => t.id === config.themeId) ?? STUDIO_THEMES[0];
  const isUltrawide = config.aspect === '32:9';
  const aspectClass = isUltrawide ? 'aspect-[32/11]' : 'aspect-[16/9]';
  // Fixed logical coordinate space (960x540 for 16:9, 1536x528 for 32:11)
  // Scales 1:1 in studio editor (~880-960px), 2x on 1080p, and 4x on 4K (3840x2160) LED walls.
  const baseWidth = isUltrawide ? 1536 : 960;
  const baseHeight = isUltrawide ? 528 : 540;

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const scale = containerWidth > 0 ? containerWidth / baseWidth : 1;

  const startInlineEdit = (
    e: React.MouseEvent,
    widgetId: string,
    field: 'text' | 'subtext' | 'label',
    currentText: string
  ) => {
    if (!interactive || !onUpdateWidget) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectWidget?.(widgetId);
    setDraftValue(currentText);
    setEditingField({ id: widgetId, field });
  };

  const commitInlineEdit = () => {
    if (!editingField || !onUpdateWidget) {
      setEditingField(null);
      return;
    }
    onUpdateWidget(editingField.id, { [editingField.field]: draftValue });
    setEditingField(null);
  };

  const renderEditableText = (
    w: ScreenWidget,
    field: 'text' | 'subtext' | 'label',
    displayValue: string,
    className: string,
    placeholder = '双击编辑文字'
  ) => {
    const isEditing = editingField?.id === w.id && editingField.field === field;
    if (isEditing) {
      return (
        <input
          type="text"
          autoFocus
          value={draftValue}
          onChange={(e) => setDraftValue(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onBlur={commitInlineEdit}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitInlineEdit();
            if (e.key === 'Escape') setEditingField(null);
          }}
          placeholder={placeholder}
          className="w-full min-w-[72px] rounded border border-amber-300 bg-black/70 px-1.5 py-0.5 text-center text-[13px] font-medium text-white outline-none ring-2 ring-amber-300/60"
        />
      );
    }

    return (
      <span
        onDoubleClick={(e) => startInlineEdit(e, w.id, field, displayValue)}
        title={interactive ? '双击直接编辑文字' : undefined}
        className={`${interactive ? 'cursor-text rounded px-0.5 transition hover:bg-white/10' : ''} ${className}`}
      >
        {displayValue}
      </span>
    );
  };

  const getRelativePercent = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { xPct: 10, yPct: 10 };
    const xPct = Math.round(Math.max(0, Math.min(92, ((clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.round(Math.max(0, Math.min(90, ((clientY - rect.top) / rect.height) * 100)));
    return { xPct, yPct };
  };

  const handleContextMenu = (e: React.MouseEvent, widgetId: string | null) => {
    if (!interactive || !onCanvasContextMenu) return;
    e.preventDefault();
    e.stopPropagation();
    if (widgetId) onSelectWidget?.(widgetId);
    const { xPct, yPct } = getRelativePercent(e.clientX, e.clientY);
    onCanvasContextMenu({
      clientX: e.clientX,
      clientY: e.clientY,
      xPct,
      yPct,
      widgetId,
    });
  };

  const startDrag = (
    e: React.PointerEvent,
    widget: ScreenWidget,
    mode: 'move' | 'resize'
  ) => {
    if (!interactive || !onUpdateWidget || !containerRef.current) return;
    e.stopPropagation();
    onSelectWidget?.(widget.id);

    const rect = containerRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = widget.x;
    const origY = widget.y;
    const origW = widget.w;
    const origH = widget.h;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;

      if (mode === 'move') {
        onUpdateWidget(widget.id, {
          x: Math.round(Math.max(0, Math.min(100 - origW, origX + dxPct))),
          y: Math.round(Math.max(0, Math.min(100 - origH, origY + dyPct))),
        });
      } else {
        onUpdateWidget(widget.id, {
          w: Math.round(Math.max(12, Math.min(100 - origX, origW + dxPct))),
          h: Math.round(Math.max(8, Math.min(100 - origY, origH + dyPct))),
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const renderWidgetBody = (w: ScreenWidget) => {
    const activeCardStyle = config.cardStyle ?? (w.showGlassBg === false ? 'minimal' : 'glass');
    const boxClass =
      activeCardStyle === 'minimal'
        ? 'rounded-lg border border-transparent bg-transparent'
        : activeCardStyle === 'bordered'
          ? 'rounded-lg border border-amber-200/50 bg-black/50'
          : 'rounded-lg border border-white/25 bg-white/[0.10] backdrop-blur-md shadow-inner';

    switch (w.type) {
      case 'logo':
        return (
          <div className={`flex h-full w-full items-center gap-2 px-2.5 ${boxClass}`}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-300" />
            {renderEditableText(w, 'text', w.text || '星燃现场', 'truncate text-[13px] font-medium text-white', '输入品牌名')}
          </div>
        );

      case 'title':
        return (
          <div className={`flex h-full w-full flex-col items-center justify-center px-3 text-center ${boxClass}`}>
            {renderEditableText(
              w,
              'text',
              w.text || '2027 年度星燃盛典',
              `max-w-full truncate font-semibold text-white ${
                w.fontSize === 'sm'
                  ? 'text-sm'
                  : w.fontSize === 'md'
                    ? 'text-lg'
                    : 'text-xl sm:text-2xl'
              }`,
              '输入主标题'
            )}
            {renderEditableText(
              w,
              'subtext',
              w.subtext || (interactive ? '双击添加副标题' : ''),
              `mt-0.5 max-w-full truncate text-[13px] ${w.subtext ? 'text-white/70' : 'text-white/35'}`,
              '输入副标题'
            )}
          </div>
        );

      case 'countdown':
        return (
          <div className={`flex h-full w-full flex-col items-center justify-center px-2 ${boxClass}`}>
            <div className="inline-flex items-center gap-1 text-[13px] text-white/65">
              <Clock className="h-3 w-3 shrink-0" />
              {renderEditableText(w, 'subtext', w.subtext || '本轮倒计时', 'text-[13px] text-white/65', '倒计时说明')}
            </div>
            {renderEditableText(w, 'text', w.text || '03:00', 'font-mono text-base font-semibold text-amber-300', '03:00')}
          </div>
        );

      case 'stage':
        return (
          <div className={`h-full w-full overflow-hidden p-4 ${boxClass}`}>
            {liveStageContent ??
              renderStagePlaceholder(stage, w, (field, value, cls, ph) =>
                renderEditableText(w, field, value, cls, ph)
              )}
          </div>
        );

      case 'winners': {
        const displayRows =
          liveWinners && liveWinners.length > 0
            ? liveWinners.slice(0, 6)
            : [
                { name: '林知夏', prize: '特等奖' },
                { name: '陈思远', prize: '特等奖' },
                { name: '周婉清', prize: '一等奖' },
                { name: '陆明哲', prize: '一等奖' },
              ];
        return (
          <div className={`flex h-full w-full flex-col overflow-hidden p-3 ${boxClass}`}>
            <div className="flex items-center gap-1.5 border-b border-white/10 pb-1.5 text-[13px] font-medium text-white/90">
              <Award className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              {renderEditableText(w, 'text', w.text || '中奖名单', 'truncate text-[13px] font-medium text-white/90', '输入榜单标题')}
            </div>
            <div className="mt-2 flex-1 space-y-1.5 overflow-hidden text-[13px] text-white/80">
              {displayRows.map((row, idx) => (
                <div key={`${row.name}-${row.prize}-${idx}`} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    <span className="mr-1.5 font-mono text-white/50">
                      {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                    </span>
                    {row.name}
                  </span>
                  <span className="shrink-0 text-[13px] text-amber-200/90">{row.prize}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'qrcode':
        return (
          <div className={`flex h-full w-full items-center justify-center gap-2.5 px-3 ${boxClass}`}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white p-1 text-slate-900">
              <QrCode className="h-8 w-8" />
            </div>
            <div className="flex min-w-0 flex-col">
              {renderEditableText(w, 'text', w.text || '微信扫码参与', 'truncate text-[13px] font-medium text-white', '扫码主提示')}
              {renderEditableText(w, 'subtext', w.subtext || '同步大屏互动', 'truncate text-[13px] text-white/65', '扫码副提示')}
            </div>
          </div>
        );

      case 'danmaku': {
        if (config.danmakuMode === 'off') {
          return (
            <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-white/20 text-[13px] text-white/50">
              弹幕已关闭
            </div>
          );
        }
        const items = (w.text || DEFAULT_DANMAKU_TEXT)
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean);
        return (
          <div className={`flex h-full w-full items-center overflow-hidden px-4 ${boxClass}`}>
            {editingField?.id === w.id && editingField.field === 'text' ? (
              renderEditableText(w, 'text', w.text || DEFAULT_DANMAKU_TEXT, '', '多条弹幕用 | 分隔')
            ) : (
              <div
                onDoubleClick={(e) =>
                  startInlineEdit(e, w.id, 'text', w.text || DEFAULT_DANMAKU_TEXT)
                }
                title={interactive ? '双击直接编辑弹幕示例文字（多条用 | 分隔）' : undefined}
                className={`flex gap-8 whitespace-nowrap text-[13px] text-white/85 ${
                  interactive ? 'cursor-text rounded px-1 hover:bg-white/10' : ''
                }`}
              >
                {items.map((line, i) => (
                  <span key={`${line}-${i}`} className={i === 1 ? 'text-amber-200' : ''}>
                    {line}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'notice':
        return (
          <div className="flex h-full w-full items-center justify-center gap-2 rounded-lg border border-amber-300/35 bg-amber-400/15 px-3 text-[13px] text-amber-100">
            <Bell className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            {renderEditableText(w, 'text', w.text || '系统公告：压轴大奖即将开始', 'truncate text-[13px] text-amber-100', '输入公告内容')}
          </div>
        );

      case 'text':
        return (
          <div
            className={`flex h-full w-full flex-col items-center justify-center overflow-hidden px-3 py-2 text-center ${boxClass}`}
          >
            {renderEditableText(
              w,
              'text',
              w.text || '自定义文本',
              `max-w-full break-words font-semibold text-white ${
                w.fontSize === 'sm'
                  ? 'text-[13px]'
                  : w.fontSize === 'lg'
                    ? 'text-xl'
                    : 'text-[15px]'
              }`,
              '输入文本'
            )}
            {(w.subtext || (interactive && selectedWidgetId === w.id)) &&
              renderEditableText(
                w,
                'subtext',
                w.subtext || '双击添加说明',
                `mt-0.5 max-w-full truncate text-[13px] ${w.subtext ? 'text-white/75' : 'text-white/35'}`,
                '补充说明'
              )}
          </div>
        );

      case 'image':
        return (
          <div
            className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden ${boxClass}`}
          >
            {w.imageUrl ? (
              <img
                src={w.imageUrl}
                alt={w.label}
                draggable={false}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-[13px] text-white/70">
                <ImageIcon className="h-6 w-6 text-amber-200/80" />
                {renderEditableText(w, 'label', w.label || '图片占位区', 'text-[13px] text-white/70', '图片名称')}
              </div>
            )}
            {w.subtext && (
              <div className="absolute right-0 bottom-0 left-0 bg-black/55 px-2 py-1 text-center backdrop-blur-xs">
                {renderEditableText(w, 'subtext', w.subtext, 'text-[13px] text-white', '图片说明')}
              </div>
            )}
          </div>
        );
    }
  };

  const frameStyle = config.frameStyle ?? 'classic-header';
  const hasCustomBgColor = Boolean(config.customBgColor);
  const hasCustomBgImage = Boolean(config.customBgImage);
  const glowOpacity = Math.max(0, Math.min(1, (config.glowIntensity ?? 65) / 100));
  const bgBrightness = Math.max(30, Math.min(150, config.bgBrightness ?? 100));
  const shadowMode = config.bgShadowMode ?? (hasCustomBgImage ? 'full' : 'none');
  const shadowAlpha = Math.max(0, Math.min(0.9, (config.bgShadowOpacity ?? (hasCustomBgImage ? 30 : 45)) / 100));

  const bgInlineStyle: React.CSSProperties = {
    ...(hasCustomBgColor ? { backgroundColor: config.customBgColor, backgroundImage: 'none' } : {}),
    ...(hasCustomBgImage
      ? {
          backgroundImage: `url(${config.customBgImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : {}),
    filter: bgBrightness !== 100 ? `brightness(${bgBrightness}%)` : undefined,
  };

  const shadowOverlayStyle: React.CSSProperties | null =
    shadowMode === 'none' || shadowAlpha <= 0
      ? null
      : {
          background:
            shadowMode === 'vignette'
              ? `radial-gradient(ellipse 68% 62% at 50% 50%, transparent 22%, rgba(0,0,0,${shadowAlpha}) 100%)`
              : shadowMode === 'top'
                ? `linear-gradient(to bottom, rgba(0,0,0,${shadowAlpha}) 0%, rgba(0,0,0,${shadowAlpha * 0.55}) 38%, transparent 78%)`
                : shadowMode === 'bottom'
                  ? `linear-gradient(to top, rgba(0,0,0,${shadowAlpha}) 0%, rgba(0,0,0,${shadowAlpha * 0.55}) 38%, transparent 78%)`
                  : shadowMode === 'left'
                    ? `linear-gradient(to right, rgba(0,0,0,${shadowAlpha}) 0%, rgba(0,0,0,${shadowAlpha * 0.55}) 40%, transparent 80%)`
                    : shadowMode === 'right'
                      ? `linear-gradient(to left, rgba(0,0,0,${shadowAlpha}) 0%, rgba(0,0,0,${shadowAlpha * 0.55}) 40%, transparent 80%)`
                      : shadowMode === 'center'
                        ? `radial-gradient(ellipse 58% 54% at 50% 50%, rgba(0,0,0,${shadowAlpha}) 0%, rgba(0,0,0,${shadowAlpha * 0.48}) 55%, transparent 92%)`
                        : `rgba(0,0,0,${shadowAlpha})`,
        };

  return (
    <div
      ref={containerRef}
      onClick={() => interactive && onSelectWidget?.(null)}
      onContextMenu={(e) => handleContextMenu(e, null)}
      className={`relative w-full overflow-hidden select-none ${
        borderless ? '' : 'rounded-xl shadow-lg ring-1 ring-black/10'
      } ${aspectClass}`}
    >
      <div
        style={{
          width: `${baseWidth}px`,
          height: `${baseHeight}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
        className="relative overflow-hidden"
      >
      {/* Dedicated background layer so brightness adjustment never dims foreground text/widgets */}
      <div
        style={bgInlineStyle}
        className={`pointer-events-none absolute inset-0 ${
          !hasCustomBgColor && !hasCustomBgImage ? `bg-gradient-to-br ${theme.canvasBg}` : ''
        }`}
      />

      {/* Positional background shadow scrim layer (dim bright areas to highlight specific content) */}
      {shadowOverlayStyle && (
        <div
          style={shadowOverlayStyle}
          className="pointer-events-none absolute inset-0 z-[1]"
        />
      )}

      {/* Ambient radial stage spotlight reacting to glowIntensity */}
      <div
        style={{
          opacity: glowOpacity * 0.55,
          background: `radial-gradient(ellipse 65% 48% at 50% 18%, ${theme.accentHex}55 0%, transparent 72%)`,
        }}
        className="pointer-events-none absolute inset-0 z-[1]"
      />

      {/* Animated Main-Screen Danmaku Overlay (Toggle + Speed + Top/Middle/Bottom/Fullscreen) */}
      {(() => {
        const dmEnabled =
          config.danmakuEnabled !== undefined
            ? config.danmakuEnabled
            : config.danmakuMode !== 'off';
        if (!dmEnabled) return null;

        const dmPos =
          config.danmakuPosition ??
          (config.danmakuMode === 'fullscreen' ? 'fullscreen' : 'bottom');
        const dmSpeed = config.danmakuSpeed ?? 'normal';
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
                className={`animate-danmaku absolute left-0 whitespace-nowrap rounded-full bg-black/35 px-3 py-0.5 text-[13px] font-medium shadow-xs backdrop-blur-[2px] ${lane.color}`}
              >
                {lane.text}
              </div>
            ))}
          </div>
        );
      })()}

      {/* REAL Unified Stage Frame Styles (rendered inside canvas so NEVER covered) */}
      {frameStyle === 'classic-header' && (
        <div className="pointer-events-none absolute top-0 right-0 left-0 z-[1] h-[19%] border-b border-amber-200/35 bg-gradient-to-b from-black/45 via-black/25 to-transparent" />
      )}

      {frameStyle === 'ceremony-border' && (
        <>
          <div className="pointer-events-none absolute inset-2 z-[2] rounded-lg border-2 border-amber-300/65" />
          <div className="pointer-events-none absolute inset-3.5 z-[2] rounded-md border border-amber-200/30" />
          {/* 4 Ornamental corner brackets */}
          <div className="pointer-events-none absolute top-1.5 left-1.5 z-[2] h-5 w-5 border-t-[3px] border-l-[3px] border-amber-300" />
          <div className="pointer-events-none absolute top-1.5 right-1.5 z-[2] h-5 w-5 border-t-[3px] border-r-[3px] border-amber-300" />
          <div className="pointer-events-none absolute bottom-1.5 left-1.5 z-[2] h-5 w-5 border-b-[3px] border-l-[3px] border-amber-300" />
          <div className="pointer-events-none absolute right-1.5 bottom-1.5 z-[2] h-5 w-5 border-r-[3px] border-b-[3px] border-amber-300" />
        </>
      )}

      {frameStyle === 'bottom-dock' && (
        <div className="pointer-events-none absolute right-0 bottom-0 left-0 z-[1] h-[18%] border-t-2 border-amber-400/75 bg-black/50 backdrop-blur-xs" />
      )}

      {/* Subtle Dual-Split Guide */}
      {config.aspect === 'dual' && (
        <div className="pointer-events-none absolute top-0 bottom-0 left-[68%] border-l border-dashed border-white/30" />
      )}

      {config.widgets
        .filter((w) => w.visible && !w.removed)
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((w) => {
          const isSelected = interactive && selectedWidgetId === w.id;
          const isCoreStage = w.type === 'stage';

          return (
            <div
              key={w.id}
              onPointerDown={(e) => {
                if (editingField?.id === w.id) return;
                startDrag(e, w, 'move');
              }}
              onClick={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                onSelectWidget?.(w.id);
              }}
              onContextMenu={(e) => handleContextMenu(e, w.id)}
              style={{
                left: `${w.x}%`,
                top: `${w.y}%`,
                width: `${w.w}%`,
                height: `${w.h}%`,
                zIndex: w.zIndex,
              }}
              className={`group absolute ${
                interactive ? 'cursor-move hover:ring-1 hover:ring-white/65' : ''
              } ${isSelected ? 'ring-2 ring-orange-400' : ''}`}
            >
              {renderWidgetBody(w)}

              {/* Direct Delete Button on Hover/Select (NEVER shown on core stage area) */}
              {interactive && !isCoreStage && onDeleteWidget && (
                <button
                  type="button"
                  title={`删除「${w.label}」`}
                  aria-label={`删除 ${w.label}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteWidget(w.id);
                  }}
                  className={`absolute top-1.5 right-1.5 z-30 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-red-600/90 text-white shadow-sm transition hover:bg-red-700 ${
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Selected label badge & core lock indicator — flips below/right when near canvas edge so overflow-hidden never clips it */}
              {isSelected && (
                <div
                  className={`pointer-events-none absolute z-30 inline-flex items-center gap-1 rounded bg-orange-600 px-2 py-0.5 text-[13px] font-medium whitespace-nowrap text-white shadow-sm ${
                    w.y < 9 ? 'top-full mt-1' : '-top-6'
                  } ${w.x > 64 ? 'right-0' : 'left-0'}`}
                >
                  {isCoreStage && <Lock className="h-3 w-3" />}
                  <span>{isCoreStage ? `${w.label}（不可删）` : w.label}</span>
                </div>
              )}

              {/* Resize handle — always available on hover for core stage, and on select for all */}
              {interactive && (
                <div
                  onPointerDown={(e) => startDrag(e, w, 'resize')}
                  title="拖拽调整展示区间大小"
                  className={`absolute -right-1.5 -bottom-1.5 z-30 h-3.5 w-3.5 cursor-nwse-resize rounded-xs bg-white ring-2 ring-orange-600 transition ${
                    isSelected
                      ? 'opacity-100'
                      : isCoreStage
                        ? 'opacity-0 group-hover:opacity-100'
                        : 'opacity-0'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
