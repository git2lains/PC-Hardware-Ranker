import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Cpu,
  Gauge,
  Info,
  Monitor,
  Sparkles,
} from 'lucide-react';
import type {
  CapabilityTier,
  EffectiveCpuItem,
  EffectiveGpuItem,
  ResolutionKey,
} from '../types/hardware';
import {
  RESOLUTION_OPTIONS,
  analyzeBottleneck,
  recommendCpusForGpu,
  recommendGpusForCpu,
} from '../utils/calculator';
import { SearchableSelect, type SelectOption } from './SearchableSelect';

interface BottleneckCheckerProps {
  cpus: EffectiveCpuItem[];
  gpus: EffectiveGpuItem[];
}

const PRESET_SCENARIOS: Array<{
  label: string;
  cpuPattern: RegExp;
  gpuPattern: RegExp;
  resolution: ResolutionKey;
}> = [
  {
    label: '2K 甜点均衡 · 7800X3D + 4070 SUPER',
    cpuPattern: /Ryzen 7 7800X3D$/i,
    gpuPattern: /RTX 4070 SUPER$/i,
    resolution: '1440p',
  },
  {
    label: '1080P 低U高显 · 12400F + 4090',
    cpuPattern: /Core i5 12400F$/i,
    gpuPattern: /RTX 4090$/i,
    resolution: '1080p',
  },
  {
    label: '4K 高U低显 · 9800X3D + 4060',
    cpuPattern: /Ryzen 7 9800X3D$/i,
    gpuPattern: /RTX 4060$/i,
    resolution: '2160p',
  },
  {
    label: '双弱均衡预警 · i3 10100 + GTX 1650 @2K',
    cpuPattern: /Core i3 10100$/i,
    gpuPattern: /GTX 1650$/i,
    resolution: '1440p',
  },
];

function TierMeter({
  title,
  subtitle,
  tier,
}: {
  title: string;
  subtitle: string;
  tier: CapabilityTier;
}) {
  const toneColors: Record<CapabilityTier['tone'], { badge: string; bar: string }> = {
    danger: {
      badge: 'bg-rose-500/20 text-rose-300 ring-rose-500/40',
      bar: 'bg-rose-500',
    },
    warn: {
      badge: 'bg-amber-500/20 text-amber-300 ring-amber-500/40',
      bar: 'bg-amber-400',
    },
    good: {
      badge: 'bg-cyan-500/20 text-cyan-300 ring-cyan-500/40',
      bar: 'bg-cyan-400',
    },
    great: {
      badge: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40',
      bar: 'bg-emerald-400',
    },
    elite: {
      badge: 'bg-purple-500/20 text-purple-300 ring-purple-500/40',
      bar: 'bg-purple-400',
    },
  };

  const style = toneColors[tier.tone];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-slate-400">{title}</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-100">{subtitle}</div>
        </div>
        <span
          className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ring-1 ${style.badge}`}
        >
          L{tier.level} · {tier.label}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((lvl) => (
          <div
            key={lvl}
            className={`h-2 rounded-full transition-all ${
              lvl <= tier.level ? style.bar : 'bg-slate-800'
            }`}
          />
        ))}
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-slate-400">{tier.summary}</p>
    </div>
  );
}

export function BottleneckChecker({ cpus, gpus }: BottleneckCheckerProps) {
  const [resolution, setResolution] = useState<ResolutionKey>('1440p');
  const [cpuId, setCpuId] = useState('');
  const [gpuId, setGpuId] = useState('');

  // Initialize sensible defaults once data arrives
  useEffect(() => {
    if (!cpuId && cpus.length > 0) {
      const defCpu =
        cpus.find((c) => /Ryzen 7 7800X3D$/i.test(c.name)) ??
        cpus.find((c) => /14600K/i.test(c.name)) ??
        cpus[0];
      setCpuId(defCpu.id);
    }
    if (!gpuId && gpus.length > 0) {
      const defGpu =
        gpus.find((g) => /RTX 4070 SUPER$/i.test(g.name)) ??
        gpus.find((g) => /RTX 4070$/i.test(g.name)) ??
        gpus[0];
      setGpuId(defGpu.id);
    }
  }, [cpus, gpus, cpuId, gpuId]);

  const cpuOptions: SelectOption<EffectiveCpuItem>[] = useMemo(
    () =>
      cpus.map((c) => ({
        id: c.id,
        name: c.name,
        spec: c.spec,
        badge: c.isX3D ? 'X3D ×1.25' : undefined,
        metaText: `单核 ${c.singleCore} · 多核 ${c.multiCore} · 游戏加权 C = ${Math.round(c.gamingScore)}`,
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
        metaText: `Time Spy G = ${g.timeSpy.toLocaleString()}${g.spec ? ` · ${g.spec}` : ''}`,
        item: g,
      })),
    [gpus]
  );

  const selectedCpu = useMemo(() => cpus.find((c) => c.id === cpuId) ?? null, [cpus, cpuId]);
  const selectedGpu = useMemo(() => gpus.find((g) => g.id === gpuId) ?? null, [gpus, gpuId]);

  const analysis = useMemo(() => {
    if (!selectedCpu || !selectedGpu) return null;
    return analyzeBottleneck(selectedCpu, selectedGpu, resolution);
  }, [selectedCpu, selectedGpu, resolution]);

  const crossResAnalyses = useMemo(() => {
    if (!selectedCpu || !selectedGpu) return [];
    return RESOLUTION_OPTIONS.map((opt) => ({
      opt,
      result: analyzeBottleneck(selectedCpu, selectedGpu, opt.key),
    }));
  }, [selectedCpu, selectedGpu]);

  const recommendedGpus = useMemo(() => {
    if (!selectedCpu) return [];
    return recommendGpusForCpu(selectedCpu, gpus, resolution, 4);
  }, [selectedCpu, gpus, resolution]);

  const recommendedCpus = useMemo(() => {
    if (!selectedGpu) return [];
    return recommendCpusForGpu(selectedGpu, cpus, resolution, 4);
  }, [selectedGpu, cpus, resolution]);

  const applyPreset = (preset: (typeof PRESET_SCENARIOS)[number]) => {
    const c = cpus.find((item) => preset.cpuPattern.test(item.name));
    const g = gpus.find((item) => preset.gpuPattern.test(item.name));
    if (c) setCpuId(c.id);
    if (g) setGpuId(g.id);
    setResolution(preset.resolution);
  };

  // Marker position on [-1, 1] -> [0%, 100%]
  const markerPercent = analysis
    ? Math.max(2, Math.min(98, ((analysis.imbalanceIndex + 1) / 2) * 100))
    : 50;

  return (
    <section className="space-y-5">
      {/* Control Panel */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
              <Gauge className="h-5 w-5 text-cyan-400" />
              U显匹配度与绝对战力检测
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              结合 Cinebench R23、3DMark Time Spy、X3D 游戏缓存系数（×1.25）与分辨率压力系数，同时评估相对平衡度与硬件绝对算力。
            </p>
          </div>
        </div>

        {/* Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">典型场景体验：</span>
          {PRESET_SCENARIOS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 text-xs text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Resolution Selection */}
        <div className="mt-4">
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400">
            第一步：选择目标屏幕分辨率
          </label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {RESOLUTION_OPTIONS.map((opt) => {
              const active = resolution === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setResolution(opt.key)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-cyan-400/70 bg-cyan-500/15 ring-1 ring-cyan-400/40'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-100">{opt.label}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                      R = {opt.factor.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {opt.pixels} · {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* CPU & GPU Selectors */}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <SearchableSelect
            label="第二步：选择 CPU 型号"
            placeholder="搜索并选择 CPU..."
            options={cpuOptions}
            selectedId={cpuId}
            onSelect={setCpuId}
          />
          <SearchableSelect
            label="第三步：选择 GPU 显卡型号"
            placeholder="搜索并选择显卡..."
            options={gpuOptions}
            selectedId={gpuId}
            onSelect={setGpuId}
          />
        </div>
      </div>

      {analysis && selectedCpu && selectedGpu && (
        <>
          {/* Dual-Weakness or Overkill Alerts */}
          {analysis.isDualWeakWarning && analysis.dualWeakReason && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-500/50 bg-rose-950/30 p-4 text-rose-200">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <div className="text-sm font-bold text-rose-200">
                  绝对算力预警（谨防“低端均衡”陷阱）
                </div>
                <p className="mt-1 text-xs leading-relaxed text-rose-200/90">
                  {analysis.dualWeakReason}
                </p>
              </div>
            </div>
          )}

          {analysis.isOverkillHint && analysis.overkillReason && (
            <div className="flex items-start gap-3 rounded-2xl border border-cyan-500/40 bg-cyan-950/25 p-4 text-cyan-100">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
              <div>
                <div className="text-sm font-bold">分辨率升级建议</div>
                <p className="mt-1 text-xs leading-relaxed text-cyan-100/85">
                  {analysis.overkillReason}
                </p>
              </div>
            </div>
          )}

          {/* Main Dashboard: Relative Balance Gauge + Absolute Capability Tiers */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: [-1.0, 1.0] Gauge */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    相对均衡检测 · 高低差指数 I
                  </span>
                  <h3 className="mt-1 flex items-center gap-2 text-xl font-bold text-slate-100">
                    {analysis.category === 'balanced' && (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    )}
                    {analysis.categoryTitle}
                  </h3>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-950 px-4 py-2 text-right">
                  <div className="text-[11px] text-slate-400">平衡指数 I ∈ [-1.0, 1.0]</div>
                  <div
                    className={`font-mono text-2xl font-extrabold ${
                      Math.abs(analysis.imbalanceIndex) <= 0.15
                        ? 'text-emerald-400'
                        : Math.abs(analysis.imbalanceIndex) <= 0.3
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {analysis.imbalanceIndex >= 0 ? '+' : ''}
                    {analysis.imbalanceIndex.toFixed(3)}
                  </div>
                </div>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {analysis.categoryDescription}
              </p>

              {/* Bidirectional Scale [-1.0, +1.0] */}
              <div className="mt-6">
                <div className="relative h-5 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-700">
                  {/* Gradient segments */}
                  <div
                    className="absolute inset-0 opacity-85"
                    style={{
                      background:
                        'linear-gradient(90deg, #f43f5e 0%, #f59e0b 32%, #10b981 42.5%, #10b981 57.5%, #f59e0b 68%, #f43f5e 100%)',
                    }}
                  />
                  {/* Center line */}
                  <div className="absolute bottom-0 left-1/2 top-0 w-0.5 -translate-x-1/2 bg-white/60" />
                  {/* Needle */}
                  <div
                    className="absolute top-1/2 h-7 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 bg-white shadow-lg shadow-black/80 transition-all duration-300"
                    style={{ left: `${markerPercent}%` }}
                  />
                </div>

                <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-400">
                  <span>-1.0 (高U低显 / 显卡瓶颈)</span>
                  <span className="font-semibold text-emerald-400">0.0 黄金均衡 (±0.15)</span>
                  <span>+1.0 (低U高显 / CPU瓶颈)</span>
                </div>
              </div>

              {/* Key metrics strip */}
              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-800 pt-4">
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">基础平衡比 B</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-100">
                    {analysis.balanceRatio.toFixed(3)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">理论失衡/损失度</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-100">
                    {analysis.lossPercent.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">主导制约方</div>
                  <div className="mt-0.5 text-sm font-bold text-cyan-300">
                    {Math.abs(analysis.imbalanceIndex) <= 0.15
                      ? '基本无瓶颈'
                      : analysis.imbalanceIndex > 0
                        ? 'CPU 算力偏紧'
                        : '显卡算力偏紧'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Absolute Capability Rating */}
            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                绝对能力评估（{analysis.resolutionLabel}）
              </div>

              <TierMeter
                title="CPU 绝对游戏战力"
                subtitle={`${selectedCpu.name} (C = ${Math.round(analysis.cpuGamingScore)})`}
                tier={analysis.cpuTier}
              />

              <TierMeter
                title={`GPU 在 ${analysis.resolutionLabel} 下的畅玩能力`}
                subtitle={`${selectedGpu.name} (G = ${analysis.gpuScore.toLocaleString()})`}
                tier={analysis.gpuTier}
              />
            </div>
          </div>

          {/* 5-Step Transparent Formula Breakdown + Cross-Resolution Table */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h4 className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Calculator className="h-4 w-4 text-cyan-400" />
                五步算法实时演算明细
              </h4>

              <ol className="mt-3 space-y-2.5 text-xs text-slate-300">
                <li className="rounded-xl bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between font-semibold text-slate-200">
                    <span>1. CPU 游戏性能加权分 (C)</span>
                    <span className="font-mono text-cyan-300">
                      {analysis.cpuGamingScore.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    基础 = {selectedCpu.singleCore} + ({selectedCpu.multiCore} ÷ 20) ={' '}
                    {analysis.cpuRawGamingScore.toFixed(1)}
                    {selectedCpu.isX3D && (
                      <span className="ml-1.5 text-purple-300">
                        × 1.25 (X3D 缓存加成) = {analysis.cpuGamingScore.toFixed(1)}
                      </span>
                    )}
                  </div>
                </li>

                <li className="rounded-xl bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between font-semibold text-slate-200">
                    <span>2. 显卡 3DMark Time Spy 分数 (G)</span>
                    <span className="font-mono text-emerald-300">
                      {analysis.gpuScore.toLocaleString()}
                    </span>
                  </div>
                </li>

                <li className="rounded-xl bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between font-semibold text-slate-200">
                    <span>3. 分辨率压力系数 (R)</span>
                    <span className="font-mono text-cyan-300">
                      {analysis.resolutionFactor.toFixed(1)} ({analysis.resolutionLabel})
                    </span>
                  </div>
                </li>

                <li className="rounded-xl bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between font-semibold text-slate-200">
                    <span>4. 基础平衡比 (B = G ÷ (C × R))</span>
                    <span className="font-mono text-slate-100">
                      {analysis.balanceRatio.toFixed(4)}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {analysis.gpuScore} ÷ ({analysis.cpuGamingScore.toFixed(1)} ×{' '}
                    {analysis.resolutionFactor.toFixed(1)}) = {analysis.balanceRatio.toFixed(4)}
                  </div>
                </li>

                <li className="rounded-xl bg-slate-950/70 p-3">
                  <div className="flex items-center justify-between font-semibold text-slate-200">
                    <span>5. 高低差指数 (I)</span>
                    <span className="font-mono text-amber-300">
                      {analysis.imbalanceIndex >= 0 ? '+' : ''}
                      {analysis.imbalanceIndex.toFixed(4)}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {analysis.balanceRatio >= 1
                      ? `B ≥ 1 → I = 1 - (1 ÷ ${analysis.balanceRatio.toFixed(4)}) = ${analysis.imbalanceIndex.toFixed(4)}`
                      : `B < 1 → I = ${analysis.balanceRatio.toFixed(4)} - 1 = ${analysis.imbalanceIndex.toFixed(4)}`}
                  </div>
                </li>
              </ol>
            </div>

            {/* Cross-Resolution Comparison */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h4 className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Monitor className="h-4 w-4 text-cyan-400" />
                同一套硬件在不同分辨率下的表现对比
              </h4>
              <p className="mt-1 text-xs text-slate-400">
                分辨率越高，显卡负载越大，原本 1080P 下的低U高显会在 2K/4K 下自然趋于均衡。
              </p>

              <div className="mt-3 space-y-2.5">
                {crossResAnalyses.map(({ opt, result }) => {
                  const isCurrent = opt.key === resolution;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setResolution(opt.key)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                        isCurrent
                          ? 'border-cyan-500/60 bg-cyan-500/10'
                          : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-100">{opt.label}</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            R={opt.factor.toFixed(1)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {result.categoryTitle} · 显卡能力：L{result.gpuTier.level}{' '}
                          {result.gpuTier.label}
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div
                          className={`text-sm font-bold ${
                            Math.abs(result.imbalanceIndex) <= 0.15
                              ? 'text-emerald-400'
                              : Math.abs(result.imbalanceIndex) <= 0.3
                                ? 'text-amber-300'
                                : 'text-rose-400'
                          }`}
                        >
                          {result.imbalanceIndex >= 0 ? '+' : ''}
                          {result.imbalanceIndex.toFixed(3)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          B = {result.balanceRatio.toFixed(2)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Smart Partner Recommendations */}
              <div className="mt-5 grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    保留当前 CPU 推荐搭配显卡
                  </div>
                  <div className="space-y-1.5">
                    {recommendedGpus.length === 0 ? (
                      <div className="text-xs text-slate-500">暂无匹配阈值内的推荐显卡</div>
                    ) : (
                      recommendedGpus.map(({ gpu, analysis: rec }) => (
                        <button
                          key={gpu.id}
                          type="button"
                          onClick={() => setGpuId(gpu.id)}
                          className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-left text-xs hover:border-emerald-500/50"
                        >
                          <span className="truncate pr-2 text-slate-200">{gpu.name}</span>
                          <span className="shrink-0 font-mono text-emerald-400">
                            I={rec.imbalanceIndex >= 0 ? '+' : ''}
                            {rec.imbalanceIndex.toFixed(2)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                    保留当前显卡推荐搭配 CPU
                  </div>
                  <div className="space-y-1.5">
                    {recommendedCpus.length === 0 ? (
                      <div className="text-xs text-slate-500">暂无匹配阈值内的推荐 CPU</div>
                    ) : (
                      recommendedCpus.map(({ cpu, analysis: rec }) => (
                        <button
                          key={cpu.id}
                          type="button"
                          onClick={() => setCpuId(cpu.id)}
                          className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-left text-xs hover:border-cyan-500/50"
                        >
                          <span className="truncate pr-2 text-slate-200">{cpu.name}</span>
                          <span className="shrink-0 font-mono text-cyan-400">
                            I={rec.imbalanceIndex >= 0 ? '+' : ''}
                            {rec.imbalanceIndex.toFixed(2)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
