import { useState } from 'react';
import {
  Activity,
  Cpu,
  Gauge,
  MonitorCog,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import type { ActiveTab } from '../types/hardware';

interface HeaderProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  modifiedCount: number;
  onResetAll: () => void;
  cpuCount: number;
  gpuCount: number;
}

const TABS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof Cpu;
}> = [
  { id: 'cpu', label: 'CPU 天梯图', icon: Cpu },
  { id: 'gpu', label: 'GPU 天梯图', icon: MonitorCog },
  { id: 'value', label: '自定义性价比榜', icon: TrendingUp },
  { id: 'matcher', label: 'U显匹配度检测', icon: Gauge },
];

export function Header({
  activeTab,
  onChangeTab,
  modifiedCount,
  onResetAll,
  cpuCount,
  gpuCount,
}: HeaderProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const handleResetClick = () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      setTimeout(() => setConfirmingReset(false), 3500);
      return;
    }
    onResetAll();
    setConfirmingReset(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-100 sm:text-lg">
                PC-Hardware-Ranker
              </h1>
              <p className="text-xs text-slate-400">
                已收录 {cpuCount} 款 CPU · {gpuCount} 款 GPU（纯静态本地存储）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {modifiedCount > 0 ? (
              <button
                type="button"
                onClick={handleResetClick}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  confirmingReset
                    ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/25'
                    : 'border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {confirmingReset
                  ? `再次点击确认还原全部 (${modifiedCount})`
                  : `一键还原默认分数 (${modifiedCount})`}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-400">
                当前使用默认基准分数
              </span>
            )}
          </div>
        </div>

        <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
