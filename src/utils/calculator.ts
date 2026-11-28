import type {
  BalanceCategory,
  CapabilityTier,
  EffectiveCpuItem,
  EffectiveGpuItem,
  MatchAnalysis,
  ResolutionKey,
} from '../types/hardware';
import { isConsumerCpu, isConsumerGpu } from './filter';

export const RESOLUTION_OPTIONS: Array<{
  key: ResolutionKey;
  label: string;
  shortLabel: string;
  pixels: string;
  factor: number;
  desc: string;
}> = [
  {
    key: '1080p',
    label: '1080P (FHD)',
    shortLabel: '1080P',
    pixels: '1920×1080',
    factor: 4.5,
    desc: '高帧竞技主力，对 CPU 单核与缓存极为敏感',
  },
  {
    key: '1440p',
    label: '1440P (2K)',
    shortLabel: '2K 1440P',
    pixels: '2560×1440',
    factor: 6.0,
    desc: '当前主流甜点画质，CPU 与显卡负载相对均衡',
  },
  {
    key: '2160p',
    label: '2160P (4K)',
    shortLabel: '4K 2160P',
    pixels: '3840×2160',
    factor: 10.0,
    desc: '极限画质高压，显卡算力成为绝对主导',
  },
];

export const RESOLUTION_FACTORS: Record<ResolutionKey, number> = {
  '1080p': 4.5,
  '1440p': 6.0,
  '2160p': 10.0,
};

export const X3D_BONUS_MULTIPLIER = 1.25;

/**
 * Step 1: Compute raw & final CPU gaming weighted score (C).
 * C_raw = singleCore + multiCore / 20
 * If X3D: C = C_raw * 1.25
 */
export function calcCpuGamingScore(
  singleCore: number,
  multiCore: number,
  isX3D: boolean
): { raw: number; weighted: number } {
  const safeSingle = Math.max(0, singleCore);
  const safeMulti = Math.max(0, multiCore);
  const raw = safeSingle + safeMulti / 20;
  const weighted = isX3D ? raw * X3D_BONUS_MULTIPLIER : raw;
  return { raw, weighted };
}

/**
 * Evaluate CPU absolute gaming capability tier based on weighted score C.
 */
export function getCpuCapabilityTier(cpuScoreC: number): CapabilityTier {
  if (cpuScoreC < 1500) {
    return {
      level: 1,
      label: '性能薄弱',
      summary: '仅适合轻度网游或老游戏，现代 3A / 多人战场易出现严重掉帧与卡顿',
      tone: 'danger',
    };
  }
  if (cpuScoreC < 2050) {
    return {
      level: 2,
      label: '入门及格',
      summary: '满足主流单机 60 帧与常规网游需求，复杂场景下高刷表现一般',
      tone: 'warn',
    };
  }
  if (cpuScoreC < 2650) {
    return {
      level: 3,
      label: '主流甜点',
      summary: '性能充沛，可流畅应对主流 3A 大作与百帧以上竞技网游',
      tone: 'good',
    };
  }
  if (cpuScoreC < 3300) {
    return {
      level: 4,
      label: '高端高刷',
      summary: '游戏算力强劲，轻松支撑 144Hz~240Hz 高刷电竞与重度 3A',
      tone: 'great',
    };
  }
  return {
    level: 5,
    label: '旗舰顶尖',
    summary: '当前消费级第一梯队游戏算力，几乎消除各种场景下的 CPU 瓶颈',
    tone: 'elite',
  };
}

/**
 * Evaluate GPU absolute capability tier dynamically based on target resolution.
 */
export function getGpuCapabilityTier(
  timeSpyScore: number,
  resolution: ResolutionKey
): CapabilityTier {
  if (resolution === '1080p') {
    if (timeSpyScore < 4500) {
      return {
        level: 1,
        label: '算力吃紧',
        summary: '1080P 下现代 3A 大作需大幅降低画质或依赖超分才能勉强 30~45 帧',
        tone: 'danger',
      };
    }
    if (timeSpyScore < 8000) {
      return {
        level: 2,
        label: '入门可用',
        summary: '1080P 中低画质可稳 60 帧，网游流畅，大型 3A 需开启 FSR/DLSS',
        tone: 'warn',
      };
    }
    if (timeSpyScore < 13000) {
      return {
        level: 3,
        label: '主流畅玩',
        summary: '1080P 高/极高画质轻松 60~100+ 帧，绝大多数游戏毫无压力',
        tone: 'good',
      };
    }
    if (timeSpyScore < 20000) {
      return {
        level: 4,
        label: '高刷爽玩',
        summary: '1080P 极高画质高帧率统治级表现，足够拉满高刷电竞显示器',
        tone: 'great',
      };
    }
    return {
      level: 5,
      label: '旗舰溢出',
      summary: '1080P 下图形算力大幅过剩，强烈建议搭配 2K/4K 显示器释放实力',
      tone: 'elite',
    };
  }

  if (resolution === '1440p') {
    if (timeSpyScore < 8000) {
      return {
        level: 1,
        label: '性能不足',
        summary: '难以支撑 2K 分辨率现代 3A 游戏，即使降画质也易帧率不足或爆显存',
        tone: 'danger',
      };
    }
    if (timeSpyScore < 12500) {
      return {
        level: 2,
        label: '入门勉强',
        summary: '2K 需配合 DLSS/FSR 质量档 + 中高画质方可达 60 帧门槛',
        tone: 'warn',
      };
    }
    if (timeSpyScore < 19500) {
      return {
        level: 3,
        label: '主流畅玩',
        summary: '2K 高画质稳 60~100 帧的甜点区间，兼顾画面细腻度与流畅性',
        tone: 'good',
      };
    }
    if (timeSpyScore < 28000) {
      return {
        level: 4,
        label: '高刷爽玩',
        summary: '2K 极高画质/轻度光追下轻松突破 120~165 帧高刷体验',
        tone: 'great',
      };
    }
    return {
      level: 5,
      label: '旗舰越级',
      summary: '2K 全拉满高帧光追无压力，已具备流畅进军 4K 阵营的实力',
      tone: 'elite',
    };
  }

  // 2160p (4K)
  if (timeSpyScore < 14000) {
    return {
      level: 1,
      label: '严重不足',
      summary: '4K 高负载下算力严重不足，大型 3A 游戏帧率会跌至不可流畅游玩的水平',
      tone: 'danger',
    };
  }
  if (timeSpyScore < 21000) {
    return {
      level: 2,
      label: '入门尝鲜',
      summary: '4K 必须开启 DLSS/FSR 性能档并适当下调特效，方可达到 60 帧左右',
      tone: 'warn',
    };
  }
  if (timeSpyScore < 30000) {
    return {
      level: 3,
      label: '主流畅玩',
      summary: '4K 高画质配合 DLSS/FSR 可稳定流畅 60~80+ 帧体验大作',
      tone: 'good',
    };
  }
  if (timeSpyScore < 38000) {
    return {
      level: 4,
      label: '高画质爽玩',
      summary: '4K 极高画质及中重度光追下依然游刃有余，适合高端 4K 游戏玩家',
      tone: 'great',
    };
  }
  return {
    level: 5,
    label: '巅峰旗舰',
    summary: '顶级 4K 光追与高刷体验天花板，当前世代最强的单卡图形算力',
    tone: 'elite',
  };
}

function classifyBalance(index: number): {
  category: BalanceCategory;
  title: string;
  description: string;
} {
  if (Math.abs(index) <= 0.15) {
    return {
      category: 'balanced',
      title: '黄金均衡（甜点搭配）',
      description: 'CPU 与显卡在当前分辨率下负载极其匹配，两边性能都能充分释放，无明显木桶短板。',
    };
  }
  if (index > 0.15 && index <= 0.3) {
    return {
      category: 'mild_cpu_bottleneck',
      title: '轻度低U高显（CPU 略偏弱）',
      description: '整体可用，但在吃单核或同屏人数多的场景中 CPU 可能轻微制约显卡跑满。',
    };
  }
  if (index > 0.3) {
    return {
      category: 'severe_cpu_bottleneck',
      title: '明显低U高显（显卡过剩 / CPU 瓶颈）',
      description: 'CPU 算力明显跟不上显卡吞吐，显卡占用率容易不满；建议升级 CPU 或调高分辨率。',
    };
  }
  if (index < -0.15 && index >= -0.3) {
    return {
      category: 'mild_gpu_bottleneck',
      title: '轻度高U低显（显卡略偏弱）',
      description: 'CPU 仍有余量，属于偏重多核生产力或高帧网游的常见实用配法，3A 表现取决于显卡上限。',
    };
  }
  return {
    category: 'severe_gpu_bottleneck',
    title: '明显高U低显（CPU 过剩 / 显卡瓶颈）',
    description: 'CPU 大幅过剩而显卡算力成为绝对瓶颈；若以游戏为主，预算向显卡倾斜会获得更高帧数。',
  };
}

/**
 * Full 5-step matching + absolute capability & dual-weakness analysis.
 */
export function analyzeBottleneck(
  cpu: Pick<EffectiveCpuItem, 'singleCore' | 'multiCore' | 'isX3D'>,
  gpu: Pick<EffectiveGpuItem, 'timeSpy'>,
  resolution: ResolutionKey
): MatchAnalysis {
  const resMeta =
    RESOLUTION_OPTIONS.find((item) => item.key === resolution) ?? RESOLUTION_OPTIONS[1];
  const { raw: cpuRawGamingScore, weighted: cpuGamingScore } = calcCpuGamingScore(
    cpu.singleCore,
    cpu.multiCore,
    cpu.isX3D
  );

  const gpuScore = Math.max(1, gpu.timeSpy);
  const safeCpuScore = Math.max(1, cpuGamingScore);
  const balanceRatio = gpuScore / (safeCpuScore * resMeta.factor);

  const rawIndex = balanceRatio >= 1 ? 1 - 1 / balanceRatio : balanceRatio - 1;
  const imbalanceIndex = Math.max(-1, Math.min(1, rawIndex));
  const lossPercent = Math.abs(imbalanceIndex) * 100;

  const { category, title, description } = classifyBalance(imbalanceIndex);
  const cpuTier = getCpuCapabilityTier(cpuGamingScore);
  const gpuTier = getGpuCapabilityTier(gpuScore, resolution);

  // Detect "low-end balanced" or absolute capability deficit at selected resolution
  let isDualWeakWarning = false;
  let dualWeakReason: string | null = null;

  if (Math.abs(imbalanceIndex) <= 0.25 && cpuTier.level <= 2 && gpuTier.level <= 2) {
    isDualWeakWarning = true;
    dualWeakReason = `注意「低水位均衡」：当前 CPU（${cpuTier.label}）与显卡在 ${resMeta.shortLabel} 下（${gpuTier.label}）比例虽相近，但两者绝对战力均处于偏弱区间，现代大型 3A 游戏仍会流畅度不足。`;
  } else if (gpuTier.level === 1 && cpuTier.level <= 2) {
    isDualWeakWarning = true;
    dualWeakReason = `双弱告警：CPU 属于「${cpuTier.label}」，且显卡在 ${resMeta.shortLabel} 下处于「${gpuTier.label}」档位，整体平台绝对算力无法支撑当前分辨率主流游戏。`;
  } else if (gpuTier.level === 1) {
    isDualWeakWarning = true;
    dualWeakReason = `绝对算力不足告警：即使比例看似接近或尚可，该显卡在 ${resMeta.shortLabel} 下的绝对能力仅处于「${gpuTier.label}」档（Time Spy ${gpuScore.toLocaleString()}），建议降低目标分辨率或更换更高阶显卡。`;
  } else if (cpuTier.level === 1) {
    isDualWeakWarning = true;
    dualWeakReason = `CPU 绝对算力过低：当前 CPU 游戏加权分仅 ${Math.round(cpuGamingScore)}（${cpuTier.label}），在现代大型游戏与高负载后台下容易出现明显卡顿与最低帧（1% Low）暴跌。`;
  }

  let isOverkillHint = false;
  let overkillReason: string | null = null;
  if (resolution === '1080p' && cpuTier.level >= 4 && gpuTier.level >= 5) {
    isOverkillHint = true;
    overkillReason = `算力跨级提示：该配置在 1080P 下属于双旗舰组合，若非追求 240Hz~360Hz 职业级 FPS 极高帧，建议直接上 2K/4K 高刷显示器以发挥全部画质潜力。`;
  }

  return {
    resolution,
    resolutionLabel: resMeta.label,
    resolutionFactor: resMeta.factor,
    cpuRawGamingScore,
    cpuGamingScore,
    gpuScore,
    balanceRatio,
    imbalanceIndex,
    lossPercent,
    category,
    categoryTitle: title,
    categoryDescription: description,
    cpuTier,
    gpuTier,
    isDualWeakWarning,
    dualWeakReason,
    isOverkillHint,
    overkillReason,
  };
}

/**
 * Recommend balanced GPU partners for the selected CPU & resolution.
 */
export function recommendGpusForCpu(
  cpu: EffectiveCpuItem,
  gpus: EffectiveGpuItem[],
  resolution: ResolutionKey,
  limit = 4
): Array<{ gpu: EffectiveGpuItem; analysis: MatchAnalysis }> {
  const candidates = gpus
    .map((gpu) => ({
      gpu,
      analysis: analyzeBottleneck(cpu, gpu, resolution),
    }))
    .filter(
      ({ analysis }) =>
        Math.abs(analysis.imbalanceIndex) <= 0.14 && analysis.gpuTier.level >= 2
    )
    .sort((a, b) => {
      const aNonConsumer = isConsumerGpu(a.gpu.name) ? 0 : 1;
      const bNonConsumer = isConsumerGpu(b.gpu.name) ? 0 : 1;
      if (aNonConsumer !== bNonConsumer) return aNonConsumer - bNonConsumer;
      return Math.abs(a.analysis.imbalanceIndex) - Math.abs(b.analysis.imbalanceIndex);
    });

  // Pick diverse items (avoid too many identical-score variants next to each other)
  const picked: Array<{ gpu: EffectiveGpuItem; analysis: MatchAnalysis }> = [];
  const seenScoreBucket = new Set<number>();
  for (const item of candidates) {
    const bucket = Math.round(item.gpu.timeSpy / 500);
    if (seenScoreBucket.has(bucket) && candidates.length > limit * 2) continue;
    seenScoreBucket.add(bucket);
    picked.push(item);
    if (picked.length >= limit) break;
  }

  if (picked.length < limit) {
    for (const item of candidates) {
      if (!picked.some((p) => p.gpu.id === item.gpu.id)) {
        picked.push(item);
        if (picked.length >= limit) break;
      }
    }
  }
  return picked;
}

/**
 * Recommend balanced CPU partners for the selected GPU & resolution.
 */
export function recommendCpusForGpu(
  gpu: EffectiveGpuItem,
  cpus: EffectiveCpuItem[],
  resolution: ResolutionKey,
  limit = 4
): Array<{ cpu: EffectiveCpuItem; analysis: MatchAnalysis }> {
  // Prioritize desktop mainstream/gaming CPUs (avoid mobile/server clutter when plenty exist)
  const candidates = cpus
    .map((cpu) => ({
      cpu,
      analysis: analyzeBottleneck(cpu, gpu, resolution),
    }))
    .filter(
      ({ analysis }) =>
        Math.abs(analysis.imbalanceIndex) <= 0.14 && analysis.cpuTier.level >= 2
    )
    .sort((a, b) => {
      const aNonConsumer = isConsumerCpu(a.cpu.name) ? 0 : 1;
      const bNonConsumer = isConsumerCpu(b.cpu.name) ? 0 : 1;
      if (aNonConsumer !== bNonConsumer) return aNonConsumer - bNonConsumer;
      const aDesktop = /\b(HX|HS|H|U|M\d|Apple|Threadripper|EPYC|Xeon)\b/i.test(a.cpu.name) ? 1 : 0;
      const bDesktop = /\b(HX|HS|H|U|M\d|Apple|Threadripper|EPYC|Xeon)\b/i.test(b.cpu.name) ? 1 : 0;
      if (aDesktop !== bDesktop) return aDesktop - bDesktop;
      return Math.abs(a.analysis.imbalanceIndex) - Math.abs(b.analysis.imbalanceIndex);
    });

  const picked: Array<{ cpu: EffectiveCpuItem; analysis: MatchAnalysis }> = [];
  const seenScoreBucket = new Set<number>();
  for (const item of candidates) {
    const bucket = Math.round(item.cpu.gamingScore / 80);
    if (seenScoreBucket.has(bucket) && candidates.length > limit * 2) continue;
    seenScoreBucket.add(bucket);
    picked.push(item);
    if (picked.length >= limit) break;
  }

  if (picked.length < limit) {
    for (const item of candidates) {
      if (!picked.some((p) => p.cpu.id === item.cpu.id)) {
        picked.push(item);
        if (picked.length >= limit) break;
      }
    }
  }
  return picked;
}
