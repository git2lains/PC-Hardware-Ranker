import { useMemo, useState } from 'react';
import { Plus, Sparkles, Trash2, TrendingUp } from 'lucide-react';
import type {
  EffectiveCpuItem,
  EffectiveGpuItem,
  ValueListEntry,
  ValueListState,
} from '../types/hardware';
import { SearchableSelect, type SelectOption } from './SearchableSelect';

type CpuMetric = 'gamingScore' | 'multiCore' | 'singleCore';

interface ValueLeaderboardProps {
  cpus: EffectiveCpuItem[];
  gpus: EffectiveGpuItem[];
  valueList: ValueListState;
  onUpdateValueList: (kind: 'cpus' | 'gpus', entries: ValueListEntry[]) => void;
}

const SAMPLE_CPU_PRESETS: Array<{ pattern: RegExp; price: number }> = [
  { pattern: /Intel Core i5 12400F$/i, price: 699 },
  { pattern: /AMD Ryzen 5 7500F$/i, price: 899 },
  { pattern: /AMD Ryzen 5 9600X$/i, price: 1499 },
  { pattern: /AMD Ryzen 7 7800X3D$/i, price: 2499 },
  { pattern: /AMD Ryzen 7 9800X3D$/i, price: 3699 },
  { pattern: /Intel Core i5 14600KF$/i, price: 1499 },
];

const SAMPLE_GPU_PRESETS: Array<{ pattern: RegExp; price: number }> = [
  { pattern: /GeForce RTX 4060$/i, price: 2299 },
  { pattern: /Radeon RX 7700 XT$/i, price: 2799 },
  { pattern: /GeForce RTX 4070 SUPER$/i, price: 4699 },
  { pattern: /Radeon RX 7900 XT$/i, price: 4999 },
  { pattern: /GeForce RTX 5070 Ti$/i, price: 6299 },
  { pattern: /GeForce RTX 4090$/i, price: 13999 },
];

export function ValueLeaderboard({
  cpus,
  gpus,
  valueList,
  onUpdateValueList,
}: ValueLeaderboardProps) {
  const [subTab, setSubTab] = useState<'cpus' | 'gpus'>('cpus');
  const [cpuMetric, setCpuMetric] = useState<CpuMetric>('gamingScore');
  const [selectedId, setSelectedId] = useState('');
  const [priceInput, setPriceInput] = useState('');

  const cpuMap = useMemo(() => new Map(cpus.map((c) => [c.id, c])), [cpus]);
  const gpuMap = useMemo(() => new Map(gpus.map((g) => [g.id, g])), [gpus]);

  const cpuOptions: SelectOption<EffectiveCpuItem>[] = useMemo(
    () =>
      cpus.map((c) => ({
        id: c.id,
        name: c.name,
        spec: c.spec,
        badge: c.isX3D ? 'X3D' : undefined,
        metaText: `单核 ${c.singleCore} · 多核 ${c.multiCore} · 游戏分 ${Math.round(c.gamingScore)}`,
        item: c,
      })),
    [cpus]
  );

  const gpuOptions: SelectOption<EffectiveGpuItem>[] = useMemo(
    () =>
      gpus.map((g) => ({
        id: g.id,
        name: g.name,
        spec: g.spec,
        metaText: `Time Spy ${g.timeSpy.toLocaleString()}${g.spec ? ` · ${g.spec}` : ''}`,
        item: g,
      })),
    [gpus]
  );

  const currentEntries = valueList[subTab];

  const rankedItems = useMemo(() => {
    const rows: Array<{
      id: string;
      name: string;
      spec: string;
      badge?: string;
      score: number;
      price: number;
      ratioPerYuan: number;
    }> = [];

    for (const entry of currentEntries) {
      if (entry.price <= 0) continue;
      if (subTab === 'cpus') {
        const cpu = cpuMap.get(entry.id);
        if (!cpu) continue;
        const score =
          cpuMetric === 'singleCore'
            ? cpu.singleCore
            : cpuMetric === 'multiCore'
              ? cpu.multiCore
              : cpu.gamingScore;
        rows.push({
          id: cpu.id,
          name: cpu.name,
          spec: cpu.spec,
          badge: cpu.isX3D ? 'X3D ×1.25' : undefined,
          score,
          price: entry.price,
          ratioPerYuan: score / entry.price,
        });
      } else {
        const gpu = gpuMap.get(entry.id);
        if (!gpu) continue;
        rows.push({
          id: gpu.id,
          name: gpu.name,
          spec: gpu.spec,
          score: gpu.timeSpy,
          price: entry.price,
          ratioPerYuan: gpu.timeSpy / entry.price,
        });
      }
    }

    rows.sort((a, b) => b.ratioPerYuan - a.ratioPerYuan);
    return rows;
  }, [currentEntries, subTab, cpuMap, gpuMap, cpuMetric]);

  const topRatio = rankedItems.length > 0 ? Math.max(0.0001, rankedItems[0].ratioPerYuan) : 1;

  const handleAdd = () => {
    const price = Number(priceInput);
    if (!selectedId || !Number.isFinite(price) || price <= 0) return;

    const existingIdx = currentEntries.findIndex((e) => e.id === selectedId);
    const next = [...currentEntries];
    if (existingIdx >= 0) {
      next[existingIdx] = { id: selectedId, price: Math.round(price) };
    } else {
      next.push({ id: selectedId, price: Math.round(price) });
    }
    onUpdateValueList(subTab, next);
    setPriceInput('');
  };

  const handleUpdatePrice = (id: string, rawPrice: string) => {
    const num = Number(rawPrice);
    if (!Number.isFinite(num) || num <= 0) return;
    onUpdateValueList(
      subTab,
      currentEntries.map((e) => (e.id === id ? { ...e, price: Math.round(num) } : e))
    );
  };

  const handleRemove = (id: string) => {
    onUpdateValueList(
      subTab,
      currentEntries.filter((e) => e.id !== id)
    );
  };

  const handleLoadSamples = () => {
    const presets = subTab === 'cpus' ? SAMPLE_CPU_PRESETS : SAMPLE_GPU_PRESETS;
    const pool = subTab === 'cpus' ? cpus : gpus;
    const matched: ValueListEntry[] = [];
    for (const preset of presets) {
      const found = pool.find((item) => preset.pattern.test(item.name));
      if (found) matched.push({ id: found.id, price: preset.price });
    }
    if (matched.length > 0) {
      onUpdateValueList(subTab, matched);
    }
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
              <TrendingUp className="h-5 w-5 text-cyan-400" />
              自定义性价比榜（跑分 ÷ 价格）
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              自行搜索在售型号并填写你查到的实时价格（元），系统自动按「每百元跑分」生成你的专属性价比排行榜并保存至本地。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-xl bg-slate-950 p-1 ring-1 ring-slate-800">
              <button
                type="button"
                onClick={() => {
                  setSubTab('cpus');
                  setSelectedId('');
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  subTab === 'cpus'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                CPU 性价比榜 ({valueList.cpus.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('gpus');
                  setSelectedId('');
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  subTab === 'gpus'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                GPU 性价比榜 ({valueList.gpus.length})
              </button>
            </div>
          </div>
        </div>

        {subTab === 'cpus' && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
            <span className="text-xs text-slate-400">CPU 计分口径：</span>
            {(
              [
                ['gamingScore', '游戏加权分 C (含 X3D×1.25)'],
                ['multiCore', 'R23 多核 (生产力)'],
                ['singleCore', 'R23 单核'],
              ] as Array<[CpuMetric, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setCpuMetric(m)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  cpuMetric === m
                    ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_auto]">
          {subTab === 'cpus' ? (
            <SearchableSelect
              label="搜索并选择 CPU 型号"
              placeholder="点击搜索 CPU 型号..."
              options={cpuOptions}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          ) : (
            <SearchableSelect
              label="搜索并选择 GPU 型号"
              placeholder="点击搜索 GPU 型号..."
              options={gpuOptions}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              当前到手价 (RMB)
            </label>
            <input
              type="number"
              min={1}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAdd();
              }}
              placeholder="例如 1499"
              className="h-[46px] w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!selectedId || !priceInput || Number(priceInput) <= 0}
              className="inline-flex h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 md:w-auto"
            >
              <Plus className="h-4 w-4" />
              加入排行
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={handleLoadSamples}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            填入常见热门型号示例价（供快速体验）
          </button>

          {currentEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateValueList(subTab, [])}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空当前榜单
            </button>
          )}
        </div>
      </div>

      {rankedItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-300">
            当前 {subTab === 'cpus' ? 'CPU' : 'GPU'} 性价比对比榜暂无数据
          </p>
          <p className="mt-1 text-xs text-slate-500">
            在上方搜索你想对比的硬件并输入价格加入榜单，或点击「填入常见热门型号示例价」立即预览效果。
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {rankedItems.map((row, idx) => {
            const pct = Math.max(4, (row.ratioPerYuan / topRatio) * 100);
            const scorePer100 = row.ratioPerYuan * 100;
            return (
              <div
                key={row.id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 transition hover:border-slate-700"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                        idx === 0
                          ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/50'
                          : idx === 1
                            ? 'bg-slate-300/20 text-slate-200'
                            : idx === 2
                              ? 'bg-orange-500/20 text-orange-300'
                              : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold text-slate-100">{row.name}</span>
                        {row.badge && (
                          <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                            {row.badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        基准跑分：{Math.round(row.score).toLocaleString()}
                        {row.spec ? ` · ${row.spec}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-500">¥</span>
                      <input
                        type="number"
                        min={1}
                        defaultValue={row.price}
                        key={`${row.id}-${row.price}`}
                        onBlur={(e) => handleUpdatePrice(row.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleUpdatePrice(row.id, (e.target as HTMLInputElement).value);
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>

                    <div className="min-w-[110px] text-right">
                      <div className="text-[11px] text-slate-500">每百元跑分</div>
                      <div className="font-mono text-sm font-bold text-cyan-300">
                        {scorePer100.toFixed(1)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(row.id)}
                      title="移出榜单"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      subTab === 'cpus'
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-400'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
