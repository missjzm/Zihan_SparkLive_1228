import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title?: string;
  targetName: string;
  description?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Rule 10: All delete operations require an explicit confirmation modal.
 * Rule 2 (>=13px), Rule 6 (equal-width action buttons).
 */
export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title = '确认删除',
  targetName,
  description = '删除后将无法恢复，请确认是否继续。',
  confirmLabel = '确认删除',
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return createPortal(
    <div
      className="pointer-events-auto fixed inset-0 z-[9999] flex items-center justify-center bg-[#140E26]/55 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-red-200 bg-white text-slate-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 id="confirm-delete-title" className="text-[15px] font-bold text-slate-900">
                {title}
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                确定要删除{' '}
                <strong className="break-all font-semibold text-slate-900">
                  「{targetName}」
                </strong>{' '}
                吗？
              </p>
              {description && (
                <p className="mt-1 text-[13px] text-slate-500">{description}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="关闭"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-100"
          >
            取消
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center rounded-lg bg-red-600 text-[13px] font-semibold whitespace-nowrap text-white shadow-xs transition hover:bg-red-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
