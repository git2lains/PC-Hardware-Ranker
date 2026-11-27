import { describe, expect, it } from 'vitest';
import {
  RESOLUTION_FACTORS,
  analyzeBottleneck,
  calcCpuGamingScore,
  getCpuCapabilityTier,
  getGpuCapabilityTier,
} from '../calculator';

describe('calcCpuGamingScore', () => {
  it('computes standard CPU weighted gaming score C = single + multi / 20', () => {
    const res = calcCpuGamingScore(2000, 20000, false);
    expect(res.raw).toBe(3000);
    expect(res.weighted).toBe(3000);
  });

  it('applies 1.25x bonus multiplier for X3D CPUs', () => {
    // 7800X3D style example: SC=1817, MC=17762 -> raw=2705.1 -> weighted=3381.375
    const res = calcCpuGamingScore(1817, 17762, true);
    expect(res.raw).toBeCloseTo(2705.1, 4);
    expect(res.weighted).toBeCloseTo(2705.1 * 1.25, 4);
  });
});

describe('analyzeBottleneck', () => {
  it('uses exact resolution factors R = 4.5 / 6.0 / 10.0', () => {
    expect(RESOLUTION_FACTORS['1080p']).toBe(4.5);
    expect(RESOLUTION_FACTORS['1440p']).toBe(6.0);
    expect(RESOLUTION_FACTORS['2160p']).toBe(10.0);
  });

  it('returns I = 0 when B = 1 (perfect balance)', () => {
    // C = 2000 (SC=1500, MC=10000), R = 6.0 -> C * R = 12000 -> G = 12000 -> B = 1
    const res = analyzeBottleneck(
      { singleCore: 1500, multiCore: 10000, isX3D: false },
      { timeSpy: 12000 },
      '1440p'
    );
    expect(res.balanceRatio).toBeCloseTo(1, 6);
    expect(res.imbalanceIndex).toBeCloseTo(0, 6);
    expect(res.category).toBe('balanced');
  });

  it('returns positive I = 1 - 1/B when B > 1 (low CPU / high GPU)', () => {
    // C = 2000, R = 4.5 -> C*R = 9000; G = 18000 -> B = 2.0 -> I = 1 - 0.5 = 0.5
    const res = analyzeBottleneck(
      { singleCore: 1500, multiCore: 10000, isX3D: false },
      { timeSpy: 18000 },
      '1080p'
    );
    expect(res.balanceRatio).toBeCloseTo(2.0, 6);
    expect(res.imbalanceIndex).toBeCloseTo(0.5, 6);
    expect(res.category).toBe('severe_cpu_bottleneck');
  });

  it('returns negative I = B - 1 when B < 1 (high CPU / low GPU)', () => {
    // C = 3000, R = 10.0 -> C*R = 30000; G = 15000 -> B = 0.5 -> I = -0.5
    const res = analyzeBottleneck(
      { singleCore: 2000, multiCore: 20000, isX3D: false },
      { timeSpy: 15000 },
      '2160p'
    );
    expect(res.balanceRatio).toBeCloseTo(0.5, 6);
    expect(res.imbalanceIndex).toBeCloseTo(-0.5, 6);
    expect(res.category).toBe('severe_gpu_bottleneck');
  });

  it('triggers dual-weakness warning for low-end balanced builds at 2K', () => {
    // Low CPU C = 1350, Low GPU G = 8100 @1440p -> B = 8100 / (1350*6) = 1.0 -> I = 0
    // Proportion is 100% balanced, but absolute capability is weak!
    const res = analyzeBottleneck(
      { singleCore: 1100, multiCore: 5000, isX3D: false },
      { timeSpy: 8100 },
      '1440p'
    );
    expect(res.imbalanceIndex).toBeCloseTo(0, 4);
    expect(res.isDualWeakWarning).toBe(true);
    expect(res.dualWeakReason).toBeTruthy();
  });

  it('does not trigger dual-weakness warning for strong balanced builds', () => {
    // 7800X3D + RTX 4070 SUPER at 2K
    const res = analyzeBottleneck(
      { singleCore: 1817, multiCore: 17762, isX3D: true },
      { timeSpy: 20500 },
      '1440p'
    );
    expect(Math.abs(res.imbalanceIndex)).toBeLessThanOrEqual(0.15);
    expect(res.isDualWeakWarning).toBe(false);
    expect(getCpuCapabilityTier(res.cpuGamingScore).level).toBe(5);
    expect(getGpuCapabilityTier(20500, '1440p').level).toBe(4);
  });
});
