import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CpuOverride,
  EffectiveCpuItem,
  EffectiveGpuItem,
  HardwareDataset,
  ScoreOverrides,
  ValueListEntry,
  ValueListState,
} from '../types/hardware';
import { calcCpuGamingScore } from '../utils/calculator';

const DEFAULT_DATASET_KEY = 'pchr_default_dataset_v2';
const OVERRIDES_KEY = 'pchr_user_overrides_v1';
const VALUE_LIST_KEY = 'pchr_value_list_v1';

const EMPTY_OVERRIDES: ScoreOverrides = { cpus: {}, gpus: {} };
const EMPTY_VALUE_LIST: ValueListState = { cpus: [], gpus: [] };

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useHardwareStore() {
  const [dataset, setDataset] = useState<HardwareDataset | null>(() => {
    const cached = safeParseJson<HardwareDataset | null>(
      localStorage.getItem(DEFAULT_DATASET_KEY),
      null
    );
    return cached && Array.isArray(cached.cpus) && Array.isArray(cached.gpus) ? cached : null;
  });

  const [loading, setLoading] = useState<boolean>(!dataset);
  const [error, setError] = useState<string | null>(null);

  const [overrides, setOverrides] = useState<ScoreOverrides>(() => {
    const parsed = safeParseJson<ScoreOverrides>(
      localStorage.getItem(OVERRIDES_KEY),
      EMPTY_OVERRIDES
    );
    return {
      cpus: parsed?.cpus && typeof parsed.cpus === 'object' ? parsed.cpus : {},
      gpus: parsed?.gpus && typeof parsed.gpus === 'object' ? parsed.gpus : {},
    };
  });

  const [valueList, setValueList] = useState<ValueListState>(() => {
    const parsed = safeParseJson<ValueListState>(
      localStorage.getItem(VALUE_LIST_KEY),
      EMPTY_VALUE_LIST
    );
    return {
      cpus: Array.isArray(parsed?.cpus) ? parsed.cpus : [],
      gpus: Array.isArray(parsed?.gpus) ? parsed.gpus : [],
    };
  });

  // Fetch static default JSON and sync into localStorage
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/data/hardware.json', { cache: 'no-cache' });
        if (!res.ok) {
          throw new Error(`加载硬件基准数据失败 (HTTP ${res.status})`);
        }
        const fresh = (await res.json()) as HardwareDataset;
        if (!Array.isArray(fresh.cpus) || !Array.isArray(fresh.gpus)) {
          throw new Error('硬件基准数据格式异常');
        }
        if (!active) return;
        localStorage.setItem(DEFAULT_DATASET_KEY, JSON.stringify(fresh));
        setDataset(fresh);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (!dataset) {
          setError(err instanceof Error ? err.message : '加载默认硬件数据失败');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist user score overrides
  useEffect(() => {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  }, [overrides]);

  // Persist user value leaderboard entries
  useEffect(() => {
    localStorage.setItem(VALUE_LIST_KEY, JSON.stringify(valueList));
  }, [valueList]);

  const cpus: EffectiveCpuItem[] = useMemo(() => {
    if (!dataset) return [];
    return dataset.cpus.map((raw) => {
      const ov = overrides.cpus[raw.id];
      const singleCore = ov?.singleCore ?? raw.singleCore;
      const multiCore = ov?.multiCore ?? raw.multiCore;
      const isX3D = ov?.isX3D ?? raw.isX3D;
      const { raw: rawGamingScore, weighted: gamingScore } = calcCpuGamingScore(
        singleCore,
        multiCore,
        isX3D
      );
      const isModified =
        singleCore !== raw.singleCore || multiCore !== raw.multiCore || isX3D !== raw.isX3D;

      return {
        ...raw,
        singleCore,
        multiCore,
        isX3D,
        rawGamingScore,
        gamingScore,
        defaultSingleCore: raw.singleCore,
        defaultMultiCore: raw.multiCore,
        defaultIsX3D: raw.isX3D,
        isModified,
      };
    });
  }, [dataset, overrides.cpus]);

  const gpus: EffectiveGpuItem[] = useMemo(() => {
    if (!dataset) return [];
    return dataset.gpus.map((raw) => {
      const ov = overrides.gpus[raw.id];
      const timeSpy = ov?.timeSpy ?? raw.timeSpy;
      return {
        ...raw,
        timeSpy,
        defaultTimeSpy: raw.timeSpy,
        isModified: timeSpy !== raw.timeSpy,
      };
    });
  }, [dataset, overrides.gpus]);

  const modifiedCount = useMemo(() => {
    const cpuMod = cpus.filter((c) => c.isModified).length;
    const gpuMod = gpus.filter((g) => g.isModified).length;
    return cpuMod + gpuMod;
  }, [cpus, gpus]);

  const updateCpuScore = useCallback(
    (id: string, patch: CpuOverride) => {
      const raw = dataset?.cpus.find((c) => c.id === id);
      if (!raw) return;
      setOverrides((prev) => {
        const nextCpu: CpuOverride = {
          singleCore: patch.singleCore ?? prev.cpus[id]?.singleCore ?? raw.singleCore,
          multiCore: patch.multiCore ?? prev.cpus[id]?.multiCore ?? raw.multiCore,
          isX3D: patch.isX3D ?? prev.cpus[id]?.isX3D ?? raw.isX3D,
        };
        const sameAsDefault =
          nextCpu.singleCore === raw.singleCore &&
          nextCpu.multiCore === raw.multiCore &&
          nextCpu.isX3D === raw.isX3D;

        const nextCpus = { ...prev.cpus };
        if (sameAsDefault) {
          delete nextCpus[id];
        } else {
          nextCpus[id] = nextCpu;
        }
        return { ...prev, cpus: nextCpus };
      });
    },
    [dataset]
  );

  const resetCpuScore = useCallback((id: string) => {
    setOverrides((prev) => {
      if (!prev.cpus[id]) return prev;
      const nextCpus = { ...prev.cpus };
      delete nextCpus[id];
      return { ...prev, cpus: nextCpus };
    });
  }, []);

  const updateGpuScore = useCallback(
    (id: string, timeSpy: number) => {
      const raw = dataset?.gpus.find((g) => g.id === id);
      if (!raw) return;
      setOverrides((prev) => {
        const nextGpus = { ...prev.gpus };
        if (timeSpy === raw.timeSpy) {
          delete nextGpus[id];
        } else {
          nextGpus[id] = { timeSpy };
        }
        return { ...prev, gpus: nextGpus };
      });
    },
    [dataset]
  );

  const resetGpuScore = useCallback((id: string) => {
    setOverrides((prev) => {
      if (!prev.gpus[id]) return prev;
      const nextGpus = { ...prev.gpus };
      delete nextGpus[id];
      return { ...prev, gpus: nextGpus };
    });
  }, []);

  const resetAllOverrides = useCallback(() => {
    setOverrides(EMPTY_OVERRIDES);
  }, []);

  const setCategoryValueList = useCallback(
    (kind: 'cpus' | 'gpus', entries: ValueListEntry[]) => {
      setValueList((prev) => ({ ...prev, [kind]: entries }));
    },
    []
  );

  return {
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
  };
}
