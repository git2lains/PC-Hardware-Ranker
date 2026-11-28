/**
 * Consumer vs. Server/Workstation/HEDT hardware classification helpers.
 * Used by CPU/GPU ladders and recommendation sorting.
 */

/**
 * Returns true if the CPU model is consumer-grade (desktop/mobile),
 * excluding Threadripper, EPYC, Opteron, Xeon, and server/AI workstation lines.
 */
export function isConsumerCpu(name: string): boolean {
  const n = name.trim();
  // Exclude AMD Threadripper / Threadripper PRO, EPYC, Opteron
  if (/\b(threadripper|epyc|opteron)\b/i.test(n)) return false;
  // Exclude Intel Xeon (Server & Workstation W/E/D/Scalable/Xeon 6/Max)
  if (/\bxeon\b/i.test(n)) return false;
  // Exclude other server / AI workstation CPU lines
  if (/\b(altra|ampereone|graviton|kunpeng|hygon|rtx\s+spark|dgx)\b/i.test(n)) return false;
  return true;
}

/**
 * Returns true if the GPU model is consumer-grade (desktop/mobile/iGPU),
 * excluding workstation, data center, server, and headless compute cards.
 */
export function isConsumerGpu(name: string): boolean {
  const n = name.trim();

  // NVIDIA Workstation & Server GPUs
  if (/\b(quadro|tesla|nvs)\b/i.test(n)) return false;
  if (/\brtx\s+(pro|spark)\b/i.test(n)) return false;
  if (/\brtx\s+a\d{3,4}\b/i.test(n)) return false;
  if (/^nvidia\s+rtx\s+\d{3,4}\b/i.test(n)) return false;
  if (/^nvidia\s+t(400|500|550|600|1000|1200)\b/i.test(n)) return false;
  if (
    /^nvidia\s+([ahb]\d00|gh200|gb200|gb300|b300|l40s?|l20|l4|l2|a40|a30|a16|a10g?|a2|v100|h20|cmp|p10[246])\b/i.test(
      n
    )
  ) {
    return false;
  }

  // AMD Workstation & Server GPUs
  if (/\bradeon\s+(ai\s+)?pro\b/i.test(n)) return false;
  if (/\b(firepro|firegl|firestream|instinct)\b/i.test(n)) return false;
  if (/\bfrontier\s+edition\b/i.test(n)) return false;

  // Intel Workstation & Server GPUs
  if (/\barc\s+pro\b/i.test(n)) return false;
  if (/\b(uhd|hd)\s+graphics\s+p\d+\b/i.test(n)) return false;
  if (/\bdata\s+center\s+gpu\b/i.test(n)) return false;

  return true;
}
