import { describe, expect, it } from 'vitest';
import { isConsumerCpu, isConsumerGpu } from '../filter';
import { matchHardware } from '../search';
// @ts-expect-error ESM script module without .d.ts
import { buildHardwareDataset, decodeHtmlText, detectIsX3D, parseTopCpuItems } from '../../../scripts/parser.mjs';

describe('matchHardware', () => {
  it('matches hyphenated and compact queries against space-separated names', () => {
    expect(matchHardware('Intel Core i5 12600KF', 'i5-12600kf')).toBe(true);
    expect(matchHardware('AMD Ryzen 7 7800X3D', 'r7 7800x3d')).toBe(true);
    expect(matchHardware('NVIDIA GeForce RTX 4070 Ti SUPER', '4070tisuper')).toBe(true);
    expect(matchHardware('AMD Ryzen 7 9800X3D', 'intel 9800')).toBe(false);
    expect(matchHardware('AMD Ryzen AI Max+ Pro 395', 'ai max+ pro 395')).toBe(true);
    expect(matchHardware('AMD Ryzen AI Max+ Pro 395', 'ai max 395')).toBe(true);
  });
});

describe('decodeHtmlText', () => {
  it('decodes hex/decimal HTML entities in a single pass and strips zero-width chars', () => {
    expect(decodeHtmlText('AMD Ryzen AI Max&#x2B; Pro 395')).toBe('AMD Ryzen AI Max+ Pro 395');
    expect(decodeHtmlText('AMD Ryzen AI Max&#x2b; 395')).toBe('AMD Ryzen AI Max+ 395');
    expect(decodeHtmlText('Foo &amp;#x2B; Bar')).toBe('Foo &#x2B; Bar');
    expect(decodeHtmlText('AMD Ryzen 7 6800U\u200B')).toBe('AMD Ryzen 7 6800U');
  });
});

describe('consumer hardware filters', () => {
  it('excludes Threadripper, server, and workstation CPUs while keeping consumer Pro/Max models', () => {
    expect(isConsumerCpu('AMD Ryzen Threadripper 7980X')).toBe(false);
    expect(isConsumerCpu('AMD Ryzen Threadripper PRO 9995WX')).toBe(false);
    expect(isConsumerCpu('AMD EPYC 7742')).toBe(false);
    expect(isConsumerCpu('Intel Xeon w9-3495X')).toBe(false);
    expect(isConsumerCpu('Intel Xeon E3-1231 v3')).toBe(false);

    expect(isConsumerCpu('AMD Ryzen AI Max+ Pro 395')).toBe(true);
    expect(isConsumerCpu('AMD Ryzen 9 9950X3D')).toBe(true);
    expect(isConsumerCpu('Intel Core i9 14900K')).toBe(true);
    expect(isConsumerCpu('Apple M4 Pro 14 Core')).toBe(true);
    expect(isConsumerCpu('Apple M4 Ultra')).toBe(true);
  });

  it('excludes workstation and server GPUs while keeping consumer cards', () => {
    expect(isConsumerGpu('NVIDIA RTX PRO 6000 Blackwell')).toBe(false);
    expect(isConsumerGpu('NVIDIA RTX 6000 Ada Generation')).toBe(false);
    expect(isConsumerGpu('NVIDIA RTX A6000')).toBe(false);
    expect(isConsumerGpu('NVIDIA Quadro RTX 8000')).toBe(false);
    expect(isConsumerGpu('NVIDIA Tesla T4')).toBe(false);
    expect(isConsumerGpu('NVIDIA T1000')).toBe(false);
    expect(isConsumerGpu('AMD Radeon AI PRO R9700')).toBe(false);
    expect(isConsumerGpu('AMD Radeon PRO W7900')).toBe(false);
    expect(isConsumerGpu('AMD FirePro S10000')).toBe(false);
    expect(isConsumerGpu('Intel Arc Pro B70')).toBe(false);
    expect(isConsumerGpu('Intel UHD Graphics P630')).toBe(false);

    expect(isConsumerGpu('NVIDIA GeForce RTX 5090')).toBe(true);
    expect(isConsumerGpu('NVIDIA TITAN RTX')).toBe(true);
    expect(isConsumerGpu('AMD Radeon RX 9070 XT')).toBe(true);
    expect(isConsumerGpu('AMD Radeon 8060S')).toBe(true);
    expect(isConsumerGpu('AMD Radeon VII')).toBe(true);
    expect(isConsumerGpu('Intel Arc B580')).toBe(true);
    expect(isConsumerGpu('Intel Iris Pro Graphics 580')).toBe(true);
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
    <div id="rr9001" class="flex flex-col">
      <div class="flex items-center">
        <a class="hover:no-underline" href='/cpu/amd-ryzen-ai-max-plus-pro-395'>AMD Ryzen AI Max&#x2B; Pro 395</a>
        <span class="mx-4 text-gray-400 text-sm hidden md:block">16C 32T @ 3.0GHz - 2025.01</span>
        <span class="mx-2 text-slate-900 text-sm font-bold "> 2050</span>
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
    expect(parsed).toHaveLength(2);
    expect(parsed[0].id).toBe('rr6371');
    expect(parsed[0].score).toBe(1817);
    expect(parsed[1].name).toBe('AMD Ryzen AI Max+ Pro 395');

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
