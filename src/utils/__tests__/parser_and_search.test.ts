import { describe, expect, it } from 'vitest';
import { matchHardware } from '../search';
// @ts-expect-error ESM script module without .d.ts
import { buildHardwareDataset, detectIsX3D, parseTopCpuItems } from '../../../scripts/parser.mjs';

describe('matchHardware', () => {
  it('matches hyphenated and compact queries against space-separated names', () => {
    expect(matchHardware('Intel Core i5 12600KF', 'i5-12600kf')).toBe(true);
    expect(matchHardware('AMD Ryzen 7 7800X3D', 'r7 7800x3d')).toBe(true);
    expect(matchHardware('NVIDIA GeForce RTX 4070 Ti SUPER', '4070tisuper')).toBe(true);
    expect(matchHardware('AMD Ryzen 7 9800X3D', 'intel 9800')).toBe(false);
  });
});

describe('TopCPU HTML parser', () => {
  const sampleSingleHtml = `
    <div id="rr6371" class="flex flex-col">
      <div class="flex items-center">
        <a class="hover:no-underline" href='/cpu/amd-ryzen-7-7800x3d'>AMD Ryzen 7 7800X3D</a>
        <span class="mx-4 text-gray-400 text-sm hidden md:block">8C 16T @ 4.4GHz - 2023.01</span>
        <span class="mx-2 text-slate-900 text-sm font-bold "> 1817</span>
      </div>
      <div class="bg-gray-300 mt-1"><div class='rounded bg-orange-500'></div></div>
    </div>
  `;

  const sampleMultiHtml = `
    <div id="rr6371" class="flex flex-col">
      <div class="flex items-center">
        <a class="hover:no-underline" href='/cpu/amd-ryzen-7-7800x3d'>AMD Ryzen 7 7800X3D</a>
        <span class="mx-4 text-gray-400 text-sm hidden md:block">8C 16T @ 4.4GHz - 2023.01</span>
        <span class="mx-2 text-slate-900 text-sm font-bold "> 17762</span>
      </div>
      <div class="bg-gray-300 mt-1"><div class='rounded bg-orange-500'></div></div>
    </div>
  `;

  const sampleGpuHtml = `
    <div id="rr4457" class="flex flex-col">
      <div class="flex items-center">
        <a class="hover:no-underline" href='/cpu/geforce-rtx-4090'>NVIDIA GeForce RTX 4090</a>
        <span class="mx-4 text-gray-400 text-sm hidden md:block">24GB GDDR6X - 2022.09</span>
        <span class="mx-2 text-slate-900 text-sm font-bold "> 36328</span>
      </div>
      <div class="bg-gray-300 mt-1"><div class='rounded bg-nvidia'></div></div>
    </div>
  `;

  it('extracts CPU and GPU benchmark entries and detects X3D accurately', () => {
    expect(detectIsX3D('AMD Ryzen 7 7800X3D')).toBe(true);
    expect(detectIsX3D('AMD Ryzen 7 9700X')).toBe(false);

    const parsed = parseTopCpuItems(sampleSingleHtml);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe('rr6371');
    expect(parsed[0].score).toBe(1817);

    const dataset = buildHardwareDataset(sampleSingleHtml, sampleMultiHtml, sampleGpuHtml);
    expect(dataset.cpus).toHaveLength(1);
    expect(dataset.cpus[0]).toMatchObject({
      id: 'rr6371',
      name: 'AMD Ryzen 7 7800X3D',
      brand: 'AMD',
      singleCore: 1817,
      multiCore: 17762,
      isX3D: true,
    });

    expect(dataset.gpus).toHaveLength(1);
    expect(dataset.gpus[0]).toMatchObject({
      id: 'rr4457',
      name: 'NVIDIA GeForce RTX 4090',
      brand: 'NVIDIA',
      timeSpy: 36328,
    });
  });
});
