import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  GlobalStyleSpec,
  ScreenConfig,
  StudioStage,
  isCustomPageStage,
  resolveScreenCanvasConfig,
} from '../../types/studio';
import { ScreenCanvasRenderer } from './ScreenCanvasRenderer';

interface StudioProjectionModalProps {
  open: boolean;
  stages: StudioStage[];
  activeStageIndex: number;
  globalScreen: ScreenConfig;
  globalStyle: GlobalStyleSpec;
  onChangeStageIndex: (nextIdx: number) => void;
  onClose: () => void;
}

export const StudioProjectionModal: React.FC<StudioProjectionModalProps> = ({
  open,
  stages,
  activeStageIndex,
  globalScreen,
  globalStyle,
  onChangeStageIndex,
  onClose,
}) => {
  const safeIndex = Math.max(0, Math.min(activeStageIndex, Math.max(0, stages.length - 1)));
  const currentStage = stages[safeIndex] ?? null;
  const isCustom = Boolean(currentStage && isCustomPageStage(currentStage) && currentStage.customScreen);
  const rawConfig = (isCustom ? currentStage?.customScreen : null) ?? currentStage?.customScreen ?? globalScreen;
  const activeConfig = resolveScreenCanvasConfig(rawConfig, globalStyle, true, isCustom);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && safeIndex < stages.length - 1) {
        onChangeStageIndex(safeIndex + 1);
      }
      if (e.key === 'ArrowLeft' && safeIndex > 0) {
        onChangeStageIndex(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, safeIndex, stages.length, onChangeStageIndex, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-slate-950/92 p-6 backdrop-blur-sm">
      <div className="mb-4 flex w-full max-w-[1160px] items-center justify-between text-[13px] text-white/80">
        <div className="flex items-center gap-2.5">
          <span className="font-medium text-white">大屏效果预览</span>
          {currentStage && (
            <span className="rounded-md bg-white/10 px-2.5 py-1 text-white/85">
              {safeIndex + 1} / {stages.length} · {currentStage.name}
              {!currentStage.enabled ? '（已暂停）' : ''}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3 text-[13px] text-white transition hover:bg-white/20"
        >
          <X className="h-3.5 w-3.5" />
          关闭预览
        </button>
      </div>

      <div className="w-full max-w-[1160px]">
        <ScreenCanvasRenderer
          config={activeConfig}
          stage={isCustom ? null : currentStage}
          interactive={false}
        />
      </div>

      {stages.length > 1 && (
        <div className="mt-5 flex items-center gap-2 rounded-xl bg-white/10 p-1.5 text-[13px] text-white">
          <button
            type="button"
            disabled={safeIndex <= 0}
            onClick={() => onChangeStageIndex(safeIndex - 1)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-3 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            上一环节
          </button>

          <span className="px-3 text-white/75">{currentStage?.name}</span>

          <button
            type="button"
            disabled={safeIndex >= stages.length - 1}
            onClick={() => onChangeStageIndex(safeIndex + 1)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-3 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
          >
            下一环节
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
