import { useMemo, useState } from 'react';
import { Check, Edit3, ExternalLink, RotateCcw, Search, X } from 'lucide-react';
import type { EffectiveGpuItem, GpuBrand } from '../types/hardware';
import { isConsumerGpu } from '../utils/filter';
import { matchHardware } from '../utils/search';

interface GpuLadderProps {
  gpus: EffectiveGpuItem[];
  onUpdateGpu: (id: string, timeSpy: number) => void;
  onResetGpu: (id: string) => void;
}

const BRAND_FILTERS: Array<{ key: 'ALL' | GpuBrand; label: string }> = [
  { key: 'ALL', label: '全部品牌' },
  { key: 'NVIDIA', label: 'NVIDIA' },
  { key: 'AMD', label: 'AMD' },
  { key: 'Intel', label: 'Intel' },
  { key: 'Other', label: '其他' },
];

const PAGE_STEP = 60;

export function GpuLadder({ gpus, onUpdateGpu, onResetGpu }: GpuLadderProps) {
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState<'ALL' | GpuBrand>('ALL');
  const [onlyModified, setOnlyModified] = useState(false);
  const [onlyConsumer, setOnlyConsumer] = useState(true);
  const [limit, setLimit] = useState(PAGE_STEP);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editScore, setEditScore] = useState('');

  const sortedAll = useMemo(() => {
    const base = onlyConsumer ? gpus.filter((g) => isConsumerGpu(g.name)) : [...gpus];
    return base.sort((a, b) => b.timeSpy - a.timeSpy);
  }, [gpus, onlyConsumer]);

  const maxScore = useMemo(() => {
    return sortedAll.length > 0 ? Math.max(1, sortedAll[0].timeSpy) : 1;
  }, [sortedAll]);

  const filteredWithRank = useMemo(() => {
    return sortedAll
      .map((item, idx) => ({ item, globalRank: idx + 1 }))
      .filter(({ item }) => {
        if (brand !== 'ALL' && item.brand !== brand) return false;
        if (onlyModified && !item.isModified) return false;
        if (query.trim() && !matchHardware(item.name, query, item.spec)) return false;
        return true;
      });
  }, [sortedAll, brand, onlyModified, query]);

  const visibleRows = filteredWithRank.slice(0, limit);

  const startEdit = (gpu: EffectiveGpuItem) => {
    setEditingId(gpu.id);
    setEditScore(String(gpu.timeSpy));
  };

  const saveEdit = (id: string) => {
    const score = Math.max(1, Math.round(Number(editScore) || 0));
    onUpdateGpu(id, score);
    setEditingId(null);
  };

  const getBarColor = (b: GpuBrand) => {
    if (b === 'NVIDIA') return 'from-emerald-500 to-lime-400';
    if (b === 'AMD') return 'from-rose-500 to-red-400';
    if (b === 'Intel') return 'from-sky-500 to-blue-400';
    return 'from-slate-400 to-slate-300';
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-100">
            GPU 天梯图（3DMark Time Spy 显卡分数）
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            按 3DMark Time Spy Graphics Score 降序排列；支持点击「改分」自定义超频/实测跑分并持久保存至本地。
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE_STEP);
              }}
              placeholder="搜索显卡，如 4070s、4090、7900xtx、b580..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-950/70 p-1 ring-1 ring-slate-800">
              {BRAND_FILTERS.map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => {
                    setBrand(b.key);
                    setLimit(PAGE_STEP);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    brand === b.key
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyModified((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                onlyModified
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              仅看已修改
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlyConsumer((v) => !v);
                setLimit(PAGE_STEP);
              }}
              title="默认开启：剔除服务器及工作站 GPU"
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                onlyConsumer
                  ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              仅看消费级
            </button>
          </div>
        </div>
      </div>

      <div className="text-xs text-slate-400">
        当前匹配 <span className="font-semibold text-slate-200">{filteredWithRank.length}</span>{' '}
        款显卡（显示前 {visibleRows.length} 条）
      </div>

      <div className="space-y-2">
        {visibleRows.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-14 text-center text-sm text-slate-400">
            没有符合条件的 GPU 型号
          </div>
        ) : (
          visibleRows.map(({ item, globalRank }) => {
            const widthPct = Math.max(2, Math.min(100, (item.timeSpy / maxScore) * 100));
            const isEditing = editingId === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3 transition ${
                  item.isModified
                    ? 'border-amber-500/40 bg-amber-950/15'
                    : 'border-slate-800/90 bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800/90 font-mono text-xs font-bold text-slate-300">
                      #{globalRank}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 truncate font-semibold text-slate-100 hover:text-cyan-300"
                        >
                          <span className="truncate">{item.name}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
                        </a>
                        {item.isModified && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-500/40">
                            已自定义
                          </span>
                        )}
                      </div>
                      {item.spec && (
                        <div className="mt-0.5 text-xs text-slate-400">{item.spec}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">Time Spy 显卡分</div>
                      <div className="font-mono text-sm font-bold text-emerald-300">
                        {item.timeSpy.toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.isModified && (
                        <button
                          type="button"
                          onClick={() => onResetGpu(item.id)}
                          title="还原此显卡默认分数"
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs text-amber-300 hover:bg-amber-500/20"
                        >
                          <RotateCcw className="h-3 w-3" />
                          还原
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : startEdit(item))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
                      >
                        <Edit3 className="h-3 w-3" />
                        {isEditing ? '取消' : '改分'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${getBarColor(item.brand)}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                {item.isModified && !isEditing && (
                  <div className="mt-1.5 text-[11px] text-amber-300/80">
                    原始默认：{item.defaultTimeSpy.toLocaleString()}
                  </div>
                )}

                {isEditing && (
                  <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-slate-700/80 bg-slate-950/80 p-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        3DMark Time Spy 分数
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editScore}
                        onChange={(e) => setEditScore(e.target.value)}
                        className="w-36 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => saveEdit(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                    >
                      <Check className="h-3.5 w-3.5" />
                      保存到本地
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {filteredWithRank.length > visibleRows.length && (
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setLimit((v) => v + PAGE_STEP)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            加载更多（+{Math.min(PAGE_STEP, filteredWithRank.length - visibleRows.length)}）
          </button>
          <button
            type="button"
            onClick={() => setLimit(filteredWithRank.length)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs text-slate-400 hover:text-slate-200"
          >
            显示全部 ({filteredWithRank.length})
          </button>
        </div>
      )}
    </section>
  );
}
