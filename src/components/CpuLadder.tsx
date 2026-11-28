import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { CpuBrand, CpuOverride, EffectiveCpuItem } from '../types/hardware';
import { isConsumerCpu } from '../utils/filter';
import { matchHardware } from '../utils/search';

type CpuSortKey = 'multiCore' | 'singleCore' | 'gamingScore';

interface CpuLadderProps {
  cpus: EffectiveCpuItem[];
  onUpdateCpu: (id: string, patch: CpuOverride) => void;
  onResetCpu: (id: string) => void;
}

const BRAND_FILTERS: Array<{ key: 'ALL' | CpuBrand; label: string }> = [
  { key: 'ALL', label: '全部品牌' },
  { key: 'AMD', label: 'AMD' },
  { key: 'Intel', label: 'Intel' },
  { key: 'Apple', label: 'Apple' },
  { key: 'Other', label: '其他' },
];

const PAGE_STEP = 60;

export function CpuLadder({ cpus, onUpdateCpu, onResetCpu }: CpuLadderProps) {
  const [sortBy, setSortBy] = useState<CpuSortKey>('multiCore');
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState<'ALL' | CpuBrand>('ALL');
  const [onlyX3D, setOnlyX3D] = useState(false);
  const [onlyModified, setOnlyModified] = useState(false);
  const [onlyConsumer, setOnlyConsumer] = useState(true);
  const [limit, setLimit] = useState(PAGE_STEP);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSingle, setEditSingle] = useState('');
  const [editMulti, setEditMulti] = useState('');
  const [editX3D, setEditX3D] = useState(false);

  const sortedAll = useMemo(() => {
    const base = onlyConsumer ? cpus.filter((c) => isConsumerCpu(c.name)) : [...cpus];
    base.sort((a, b) => {
      if (sortBy === 'singleCore') return b.singleCore - a.singleCore;
      if (sortBy === 'gamingScore') return b.gamingScore - a.gamingScore;
      return b.multiCore - a.multiCore;
    });
    return base;
  }, [cpus, onlyConsumer, sortBy]);

  const maxMetricValue = useMemo(() => {
    if (sortedAll.length === 0) return 1;
    const top = sortedAll[0];
    return Math.max(
      1,
      sortBy === 'singleCore'
        ? top.singleCore
        : sortBy === 'gamingScore'
          ? top.gamingScore
          : top.multiCore
    );
  }, [sortedAll, sortBy]);

  const filteredWithRank = useMemo(() => {
    return sortedAll
      .map((item, idx) => ({ item, globalRank: idx + 1 }))
      .filter(({ item }) => {
        if (brand !== 'ALL' && item.brand !== brand) return false;
        if (onlyX3D && !item.isX3D) return false;
        if (onlyModified && !item.isModified) return false;
        if (query.trim() && !matchHardware(item.name, query, item.spec)) return false;
        return true;
      });
  }, [sortedAll, brand, onlyX3D, onlyModified, query]);

  const visibleRows = filteredWithRank.slice(0, limit);

  const startEdit = (cpu: EffectiveCpuItem) => {
    setEditingId(cpu.id);
    setEditSingle(String(cpu.singleCore));
    setEditMulti(String(cpu.multiCore));
    setEditX3D(cpu.isX3D);
  };

  const saveEdit = (id: string) => {
    const sc = Math.max(1, Math.round(Number(editSingle) || 0));
    const mc = Math.max(1, Math.round(Number(editMulti) || 0));
    onUpdateCpu(id, { singleCore: sc, multiCore: mc, isX3D: editX3D });
    setEditingId(null);
  };

  const getBarColor = (b: CpuBrand) => {
    if (b === 'AMD') return 'from-orange-500 to-amber-400';
    if (b === 'Intel') return 'from-sky-500 to-cyan-400';
    if (b === 'Apple') return 'from-slate-400 to-zinc-300';
    return 'from-emerald-500 to-teal-400';
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-100">
              CPU 天梯图（Cinebench R23 基准）
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              支持按多核、单核或游戏加权分 C 排行；点击任意型号右侧「改分」可保存自定义跑分至浏览器本地存储。
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-950/80 p-1 ring-1 ring-slate-800">
            {(
              [
                ['multiCore', 'R23 多核排行'],
                ['singleCore', 'R23 单核排行'],
                ['gamingScore', '游戏加权分 C (含X3D×1.25)'],
              ] as Array<[CpuSortKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  sortBy === key
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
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
              placeholder="搜索 CPU，支持 i5-12600kf、r7 7800x3d、9800x3d..."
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
              onClick={() => setOnlyX3D((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                onlyX3D
                  ? 'border-purple-500/60 bg-purple-500/20 text-purple-200'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              仅看 X3D
            </button>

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
              title="默认开启：剔除线程撕裂者、服务器及工作站 CPU"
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
        款处理器（显示前 {visibleRows.length} 条）
      </div>

      <div className="space-y-2">
        {visibleRows.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-14 text-center text-sm text-slate-400">
            没有符合条件的 CPU 型号
          </div>
        ) : (
          visibleRows.map(({ item, globalRank }) => {
            const metricVal =
              sortBy === 'singleCore'
                ? item.singleCore
                : sortBy === 'gamingScore'
                  ? item.gamingScore
                  : item.multiCore;
            const widthPct = Math.max(2, Math.min(100, (metricVal / maxMetricValue) * 100));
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
                        {item.isX3D && (
                          <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300 ring-1 ring-purple-500/40">
                            3D V-Cache ×1.25
                          </span>
                        )}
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

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <div className="flex items-center gap-4 text-xs">
                      <div className="text-right">
                        <div className="text-slate-500">R23 单核</div>
                        <div
                          className={`font-mono font-semibold ${
                            sortBy === 'singleCore' ? 'text-cyan-300' : 'text-slate-200'
                          }`}
                        >
                          {item.singleCore.toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-slate-500">R23 多核</div>
                        <div
                          className={`font-mono font-semibold ${
                            sortBy === 'multiCore' ? 'text-cyan-300' : 'text-slate-200'
                          }`}
                        >
                          {item.multiCore.toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-slate-500">游戏分 C</div>
                        <div
                          className={`font-mono font-semibold ${
                            sortBy === 'gamingScore' ? 'text-cyan-300' : 'text-slate-200'
                          }`}
                        >
                          {Math.round(item.gamingScore).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.isModified && (
                        <button
                          type="button"
                          onClick={() => onResetCpu(item.id)}
                          title="还原此型号默认分数"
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

                {/* Progress bar */}
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${getBarColor(item.brand)}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                {item.isModified && !isEditing && (
                  <div className="mt-1.5 text-[11px] text-amber-300/80">
                    原始默认：单核 {item.defaultSingleCore} / 多核 {item.defaultMultiCore}
                    {item.defaultIsX3D ? ' / X3D' : ''}
                  </div>
                )}

                {isEditing && (
                  <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-slate-700/80 bg-slate-950/80 p-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">R23 单核</label>
                      <input
                        type="number"
                        min={1}
                        value={editSingle}
                        onChange={(e) => setEditSingle(e.target.value)}
                        className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">R23 多核</label>
                      <input
                        type="number"
                        min={1}
                        value={editMulti}
                        onChange={(e) => setEditMulti(e.target.value)}
                        className="w-32 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={editX3D}
                        onChange={(e) => setEditX3D(e.target.checked)}
                        className="accent-purple-500"
                      />
                      3D V-Cache (×1.25)
                    </label>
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
