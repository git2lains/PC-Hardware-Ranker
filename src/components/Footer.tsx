import { Database, ExternalLink, RotateCcw } from 'lucide-react';
import type { HardwareDataset } from '../types/hardware';

interface FooterProps {
  dataset: HardwareDataset | null;
  modifiedCount: number;
  onResetAll: () => void;
}

export function Footer({ dataset, modifiedCount, onResetAll }: FooterProps) {
  const formattedDate = dataset?.updatedAt
    ? new Date(dataset.updatedAt).toLocaleString('zh-CN', { hour12: false })
    : '未知';

  return (
    <footer className="mt-12 border-t border-slate-800/80 bg-slate-950/80 py-8 text-xs text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-semibold text-slate-200">
              <Database className="h-4 w-4 text-cyan-400" />
              数据来源
            </div>
            <ul className="space-y-1 text-slate-400">
              <li>
                CPU Cinebench R23 单核：{' '}
                <a
                  href={dataset?.sources.cpuSingle ?? 'https://www.topcpu.net/cpu-r/cinebench-r23-single-core'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                >
                  https://www.topcpu.net/cpu-r/cinebench-r23-single-core
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                CPU Cinebench R23 多核：{' '}
                <a
                  href={dataset?.sources.cpuMulti ?? 'https://www.topcpu.net/cpu-r/cinebench-r23-multi-core'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                >
                  https://www.topcpu.net/cpu-r/cinebench-r23-multi-core
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                GPU 3DMark Time Spy：{' '}
                <a
                  href={dataset?.sources.gpuTimeSpy ?? 'https://www.topcpu.net/gpu-r/3dmark-time-spy'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                >
                  https://www.topcpu.net/gpu-r/3dmark-time-spy
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2 md:text-right">
            <div>
              默认基准数据更新时间：<span className="font-mono text-slate-200">{formattedDate}</span>
            </div>
            <div>
              <a
                href="https://git2lains.github.io/personal-site"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
              >
                lains
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            {modifiedCount > 0 && (
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                一键还原全部自定义修改 ({modifiedCount})
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
