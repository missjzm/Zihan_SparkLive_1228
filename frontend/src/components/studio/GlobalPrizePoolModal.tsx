import React, { useRef, useState } from 'react';
import { X, Plus, Upload, Trash2, Gift, Minus } from 'lucide-react';
import {
  GlobalPrizeItem,
  PRIZE_LEVEL_OPTIONS,
  StudioStage,
  getAllocatedPrizeCount,
  makePrizeThumbSvg,
} from '../../types/studio';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface GlobalPrizePoolModalProps {
  open: boolean;
  prizePool: GlobalPrizeItem[];
  stages: StudioStage[];
  onChangePrizePool: (next: GlobalPrizeItem[]) => void;
  onClose: () => void;
}

const DEFAULT_SWATCHES: Array<[string, string, string]> = [
  ['#DC2626', '#F97316', '🏆'],
  ['#7C3AED', '#EC4899', '🎁'],
  ['#2563EB', '#38BDF8', '🎧'],
  ['#0D9488', '#34D399', '💎'],
  ['#D97706', '#FBBF24', '⭐'],
];

export const GlobalPrizePoolModal: React.FC<GlobalPrizePoolModalProps> = ({
  open,
  prizePool,
  stages,
  onChangePrizePool,
  onClose,
}) => {
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newLevel, setNewLevel] = useState(PRIZE_LEVEL_OPTIONS[0]);
  const [newName, setNewName] = useState('');
  const [newStock, setNewStock] = useState(5);
  const [pendingDelete, setPendingDelete] = useState<GlobalPrizeItem | null>(null);

  if (!open) return null;

  const totalStockSum = prizePool.reduce((sum, p) => sum + p.totalStock, 0);
  const totalAllocatedSum = prizePool.reduce(
    (sum, p) => sum + getAllocatedPrizeCount(stages, p.id),
    0
  );

  const updateItem = (id: string, patch: Partial<GlobalPrizeItem>) => {
    onChangePrizePool(prizePool.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleUploadImage = (id: string, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateItem(id, { imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const [cA, cB, emoji] = DEFAULT_SWATCHES[prizePool.length % DEFAULT_SWATCHES.length];
    const created: GlobalPrizeItem = {
      id: `gp-${Date.now().toString(36)}`,
      levelName: newLevel,
      prizeName: trimmed,
      imageUrl: makePrizeThumbSvg(trimmed.slice(0, 8), cA, cB, emoji),
      totalStock: Math.max(1, newStock),
      consumedStock: 0,
      enabled: true,
    };
    onChangePrizePool([...prizePool, created]);
    setNewName('');
    setNewStock(5);
    setAddModalOpen(false);
  };

  const handleDeleteConfirmed = () => {
    if (!pendingDelete) return;
    onChangePrizePool(prizePool.filter((p) => p.id !== pendingDelete.id));
    setPendingDelete(null);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#140E26]/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局奖品库管理"
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-[820px] flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white text-slate-900 shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-nowrap items-center justify-between gap-3 border-b border-violet-100 bg-[#F5F2FC] px-6 py-4 whitespace-nowrap">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3F2E72] text-white">
              <Gift className="h-4 w-4" />
            </span>
            <h2 className="text-[16px] font-bold text-[#2B1F52]">全局奖品库</h2>
            <span className="ml-2 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-3 py-1 text-[13px] text-slate-600">
              共 <strong className="font-mono text-[15px] font-bold text-[#2B1F52]">{prizePool.length}</strong> 档
              <span className="text-slate-300">|</span>
              总库存 <strong className="font-mono text-[15px] font-bold text-slate-900">{totalStockSum}</strong>
              <span className="text-slate-300">|</span>
              已分配 <strong className="font-mono text-[15px] font-bold text-emerald-700">{totalAllocatedSum}</strong>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex h-8 w-[108px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#33245E]"
            >
              <Plus className="h-4 w-4" />
              新增奖品
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭奖品库"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-violet-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Column Header */}
        <div className="grid grid-cols-[64px_110px_minmax(150px,1fr)_136px_80px_80px_56px] items-center gap-3 border-b border-violet-100 bg-[#FAF9FE] px-6 py-2.5 text-[13px] font-semibold whitespace-nowrap text-violet-900/65">
          <div>贴图</div>
          <div>奖项等级</div>
          <div>奖品名称</div>
          <div className="text-center">总库存</div>
          <div className="text-center">已分配</div>
          <div className="text-center">状态</div>
          <div className="text-right">操作</div>
        </div>

        {/* Rows (Rule 11: max 7 rows visible, then vertical scroll) */}
        <div
          className={`divide-y divide-slate-100 px-6 ${
            prizePool.length > 7 ? 'h-[476px] overflow-y-auto' : 'max-h-[476px] overflow-y-auto'
          }`}
        >
          {prizePool.length === 0 ? (
            <div className="py-14 text-center text-[13px] text-slate-400">
              暂无奖品，点击右上角「新增奖品」创建活动级奖品池
            </div>
          ) : (
            prizePool.map((item) => {
              const allocated = getAllocatedPrizeCount(stages, item.id);
              const overAllocated = allocated > item.totalStock;
              return (
                <div
                  key={item.id}
                  className={`grid grid-cols-[64px_110px_minmax(150px,1fr)_136px_80px_80px_56px] items-center gap-3 py-3 transition ${
                    item.enabled ? '' : 'opacity-55'
                  }`}
                >
                  {/* Thumbnail upload */}
                  <button
                    type="button"
                    onClick={() => fileRefs.current[item.id]?.click()}
                    title="点击更换奖品贴图"
                    className="group relative h-12 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-violet-200 bg-slate-100"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.prizeName}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition group-hover:opacity-100">
                      <Upload className="h-3.5 w-3.5" />
                    </span>
                    <input
                      ref={(el) => {
                        fileRefs.current[item.id] = el;
                      }}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadImage(item.id, e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                    />
                  </button>

                  {/* Level */}
                  <select
                    value={item.levelName}
                    onChange={(e) => updateItem(item.id, { levelName: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded-lg border border-violet-200 bg-white px-2 text-[13px] font-medium text-slate-800 outline-none focus:border-violet-500"
                  >
                    {!PRIZE_LEVEL_OPTIONS.includes(item.levelName) && (
                      <option value={item.levelName}>{item.levelName}</option>
                    )}
                    {PRIZE_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>

                  {/* Name */}
                  <input
                    type="text"
                    value={item.prizeName}
                    onChange={(e) => updateItem(item.id, { prizeName: e.target.value })}
                    className="h-9 w-full rounded-lg border border-violet-200 bg-white px-2.5 text-[13px] font-medium text-slate-900 outline-none focus:border-violet-500"
                  />

                  {/* Total stock stepper */}
                  <div className="inline-flex h-9 w-full items-center justify-between rounded-lg border border-violet-200 bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(item.id, { totalStock: Math.max(0, item.totalStock - 1) })
                      }
                      className="flex h-full w-9 cursor-pointer items-center justify-center text-slate-600 hover:bg-violet-50 hover:text-violet-900"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono text-[15px] font-bold text-slate-900 tabular-nums">
                      {item.totalStock}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { totalStock: item.totalStock + 1 })}
                      className="flex h-full w-9 cursor-pointer items-center justify-center text-slate-600 hover:bg-violet-50 hover:text-violet-900"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Allocated across stages */}
                  <div className="text-center font-mono text-[15px] font-bold tabular-nums">
                    <span className={overAllocated ? 'text-red-600' : 'text-emerald-700'}>
                      {allocated}
                    </span>
                  </div>

                  {/* Enabled toggle */}
                  <div className="flex justify-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      onClick={() => updateItem(item.id, { enabled: !item.enabled })}
                      className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                        item.enabled ? 'bg-[#4B3688]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                          item.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Delete */}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      title="删除奖品"
                      aria-label={`删除 ${item.prizeName}`}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-violet-100 bg-[#FAF9FE] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-[108px] cursor-pointer items-center justify-center rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#33245E]"
          >
            完成
          </button>
        </div>

        {/* Rule 9: Independent Viewport-Fixed Dialog for Adding a Prize Item (never clipped when list is empty) */}
        {addModalOpen && (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
            onClick={() => setAddModalOpen(false)}
          >
            <form
              onSubmit={handleConfirmAdd}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-violet-100 bg-[#F5F2FC] px-5 py-3.5">
                <h3 className="text-[15px] font-bold text-[#2B1F52]">新增奖品到全局库</h3>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-violet-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4 p-5 text-[13px]">
                <div>
                  <label className="block font-semibold text-slate-700">奖项等级</label>
                  <select
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-violet-200 px-2.5 text-[13px] outline-none focus:border-violet-500"
                  >
                    {PRIZE_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">奖品名称</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="例如：戴森吹风机 HD16"
                    className="mt-1.5 h-9 w-full rounded-lg border border-violet-200 px-3 text-[13px] outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">总库存数量</label>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={newStock}
                    onChange={(e) => setNewStock(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 h-9 w-full rounded-lg border border-violet-200 px-3 font-mono text-[15px] font-semibold outline-none focus:border-violet-500"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg bg-[#3F2E72] text-[13px] font-semibold text-white hover:bg-[#33245E]"
                >
                  确认新增
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Rule 10: Confirm delete modal */}
      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title="删除全局奖品"
        targetName={pendingDelete ? `${pendingDelete.levelName} · ${pendingDelete.prizeName}` : ''}
        description="删除后，已关联该奖品的活动环节将自动解除绑定。"
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDeleteConfirmed}
      />
    </div>
  );
};
