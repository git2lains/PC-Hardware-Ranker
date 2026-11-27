import { useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { ActiveTab } from './types/hardware';
import { useHardwareStore } from './hooks/useHardwareStore';
import { Header } from './components/Header';
import { CpuLadder } from './components/CpuLadder';
import { GpuLadder } from './components/GpuLadder';
import { ValueLeaderboard } from './components/ValueLeaderboard';
import { BottleneckChecker } from './components/BottleneckChecker';
import { Footer } from './components/Footer';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('matcher');
  const {
    dataset,
    cpus,
    gpus,
    loading,
    error,
    modifiedCount,
    updateCpuScore,
    resetCpuScore,
    updateGpuScore,
    resetGpuScore,
    resetAllOverrides,
    valueList,
    setCategoryValueList,
  } = useHardwareStore();

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Header
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        modifiedCount={modifiedCount}
        onResetAll={resetAllOverrides}
        cpuCount={cpus.length}
        gpuCount={gpus.length}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {loading && cpus.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
            <p className="text-sm">正在加载本地硬件跑分基准库...</p>
          </div>
        ) : error && cpus.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/30 p-5 text-sm text-rose-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        ) : (
          <>
            {activeTab === 'cpu' && (
              <CpuLadder
                cpus={cpus}
                onUpdateCpu={updateCpuScore}
                onResetCpu={resetCpuScore}
              />
            )}
            {activeTab === 'gpu' && (
              <GpuLadder
                gpus={gpus}
                onUpdateGpu={updateGpuScore}
                onResetGpu={resetGpuScore}
              />
            )}
            {activeTab === 'value' && (
              <ValueLeaderboard
                cpus={cpus}
                gpus={gpus}
                valueList={valueList}
                onUpdateValueList={setCategoryValueList}
              />
            )}
            {activeTab === 'matcher' && <BottleneckChecker cpus={cpus} gpus={gpus} />}
          </>
        )}
      </main>

      <Footer dataset={dataset} modifiedCount={modifiedCount} onResetAll={resetAllOverrides} />
    </div>
  );
}

export default App;
