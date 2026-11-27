export type CpuBrand = 'AMD' | 'Intel' | 'Apple' | 'Other';
export type GpuBrand = 'NVIDIA' | 'AMD' | 'Intel' | 'Other';
export type ResolutionKey = '1080p' | '1440p' | '2160p';

export interface RawCpuItem {
  id: string;
  name: string;
  brand: CpuBrand;
  spec: string;
  url: string;
  singleCore: number;
  multiCore: number;
  isX3D: boolean;
}

export interface RawGpuItem {
  id: string;
  name: string;
  brand: GpuBrand;
  spec: string;
  url: string;
  timeSpy: number;
}

export interface HardwareDataset {
  version: number;
  updatedAt: string;
  sources: {
    cpuSingle: string;
    cpuMulti: string;
    gpuTimeSpy: string;
  };
  counts: {
    cpus: number;
    gpus: number;
  };
  cpus: RawCpuItem[];
  gpus: RawGpuItem[];
}

export interface CpuOverride {
  singleCore?: number;
  multiCore?: number;
  isX3D?: boolean;
}

export interface GpuOverride {
  timeSpy?: number;
}

export interface ScoreOverrides {
  cpus: Record<string, CpuOverride>;
  gpus: Record<string, GpuOverride>;
}

export interface EffectiveCpuItem extends RawCpuItem {
  gamingScore: number;
  rawGamingScore: number;
  defaultSingleCore: number;
  defaultMultiCore: number;
  defaultIsX3D: boolean;
  isModified: boolean;
}

export interface EffectiveGpuItem extends RawGpuItem {
  defaultTimeSpy: number;
  isModified: boolean;
}

export interface ValueListEntry {
  id: string;
  price: number;
}

export interface ValueListState {
  cpus: ValueListEntry[];
  gpus: ValueListEntry[];
}

export interface CapabilityTier {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  summary: string;
  tone: 'danger' | 'warn' | 'good' | 'great' | 'elite';
}

export type BalanceCategory =
  | 'balanced'
  | 'mild_cpu_bottleneck'
  | 'severe_cpu_bottleneck'
  | 'mild_gpu_bottleneck'
  | 'severe_gpu_bottleneck';

export interface MatchAnalysis {
  resolution: ResolutionKey;
  resolutionLabel: string;
  resolutionFactor: number;
  cpuRawGamingScore: number;
  cpuGamingScore: number;
  gpuScore: number;
  balanceRatio: number;
  imbalanceIndex: number;
  lossPercent: number;
  category: BalanceCategory;
  categoryTitle: string;
  categoryDescription: string;
  cpuTier: CapabilityTier;
  gpuTier: CapabilityTier;
  isDualWeakWarning: boolean;
  dualWeakReason: string | null;
  isOverkillHint: boolean;
  overkillReason: string | null;
}

export type ActiveTab = 'cpu' | 'gpu' | 'value' | 'matcher';
