import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { DATA_SOURCES, buildHardwareDataset } from './parser.mjs';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'hardware.json');
const LOG_DIR = path.join(ROOT_DIR, 'logs');
const LOG_PATH = path.join(LOG_DIR, 'sync.log');

const args = new Set(process.argv.slice(2));
const NO_GIT = args.has('--no-git');
const FORCE = args.has('--force');

const MIN_CPU_COUNT = 500;
const MIN_GPU_COUNT = 400;

async function appendLog(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
    await fs.appendFile(LOG_PATH, line, 'utf8');
  } catch {
    // Ignore logging failures
  }
}

async function fetchWithRetry(url, retries = 2, timeoutMs = 20000) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${url}`);
      }

      const html = await response.text();
      if (/cf-turnstile|g-recaptcha|hcaptcha|verify you are human/i.test(html)) {
        throw new Error(`Anti-bot/CAPTCHA challenge detected at ${url}; aborting safely.`);
      }

      return html;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

function validateDataset({ cpus, gpus }) {
  if (cpus.length < MIN_CPU_COUNT) {
    throw new Error(
      `CPU count (${cpus.length}) below safety threshold (${MIN_CPU_COUNT}). Aborting overwrite.`
    );
  }
  if (gpus.length < MIN_GPU_COUNT) {
    throw new Error(
      `GPU count (${gpus.length}) below safety threshold (${MIN_GPU_COUNT}). Aborting overwrite.`
    );
  }

  const benchmarkCpu = cpus.find((c) => /7800X3D/i.test(c.name));
  if (!benchmarkCpu || benchmarkCpu.singleCore <= 0 || benchmarkCpu.multiCore <= 0 || !benchmarkCpu.isX3D) {
    throw new Error('Sanity check failed: Ryzen 7 7800X3D missing or invalid in parsed CPU dataset.');
  }

  const benchmarkGpu = gpus.find((g) => /RTX 4090\b/i.test(g.name));
  if (!benchmarkGpu || benchmarkGpu.timeSpy <= 0) {
    throw new Error('Sanity check failed: RTX 4090 missing or invalid in parsed GPU dataset.');
  }
}

async function runGit(gitArgs) {
  return execFileAsync('git', gitArgs, { cwd: ROOT_DIR });
}

async function syncToGitLab() {
  try {
    await runGit(['rev-parse', '--is-inside-work-tree']);
  } catch {
    console.warn('[sync-gitlab] 当前目录尚未初始化 Git 仓库，仅完成本地 JSON 更新。');
    await appendLog('Skipped git push: not a git repository.');
    return;
  }

  const { stdout: statusOut } = await runGit(['status', '--porcelain', '--', 'public/data/hardware.json']);
  if (!statusOut.trim()) {
    console.log('[sync-gitlab] Git 工作区无待提交变更，跳过 commit/push。');
    await appendLog('Skipped git commit: no working tree changes.');
    return;
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  await runGit(['add', 'public/data/hardware.json']);
  await runGit(['commit', '-m', `chore(data): sync hardware benchmark scores (${dateTag})`]);

  try {
    const { stdout: remoteOut } = await runGit(['remote']);
    if (!remoteOut.trim()) {
      console.warn('[sync-gitlab] 未配置 Git 远程仓库，已完成本地 commit，跳过 push。');
      await appendLog('Committed locally; skipped git push (no remote configured).');
      return;
    }

    await runGit(['push']);
    console.log('[sync-gitlab] 已成功推送最新硬件数据至 Git 远程仓库。');
    await appendLog('Successfully committed and pushed public/data/hardware.json.');
  } catch (error) {
    console.error('[sync-gitlab] Git push 失败:', error.message);
    await appendLog(`Git push failed: ${error.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  console.log('[sync] 正在并发拉取 TopCPU 基准榜单...');
  const [singleHtml, multiHtml, gpuHtml] = await Promise.all([
    fetchWithRetry(DATA_SOURCES.cpuSingle),
    fetchWithRetry(DATA_SOURCES.cpuMulti),
    fetchWithRetry(DATA_SOURCES.gpuTimeSpy),
  ]);

  const { cpus, gpus } = buildHardwareDataset(singleHtml, multiHtml, gpuHtml);
  validateDataset({ cpus, gpus });

  const normalizedCore = JSON.stringify({ cpus, gpus });
  let previousCore = null;

  try {
    const rawOld = await fs.readFile(OUTPUT_PATH, 'utf8');
    const parsedOld = JSON.parse(rawOld);
    if (Array.isArray(parsedOld.cpus) && Array.isArray(parsedOld.gpus)) {
      previousCore = JSON.stringify({ cpus: parsedOld.cpus, gpus: parsedOld.gpus });
    }
  } catch {
    // First-time generation
  }

  if (!FORCE && previousCore === normalizedCore) {
    console.log(
      `[sync] 数据无变化（CPU ${cpus.length} 款，GPU ${gpus.length} 款），跳过写入与推送。`
    );
    await appendLog(`No data changes (${cpus.length} CPUs, ${gpus.length} GPUs).`);
    return;
  }

  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    sources: DATA_SOURCES,
    counts: {
      cpus: cpus.length,
      gpus: gpus.length,
    },
    cpus,
    gpus,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  console.log(
    `[sync] 已更新 ${path.relative(ROOT_DIR, OUTPUT_PATH)}：共 ${cpus.length} 款 CPU，${gpus.length} 款 GPU。`
  );
  await appendLog(`Updated hardware.json (${cpus.length} CPUs, ${gpus.length} GPUs).`);

  if (!NO_GIT) {
    await syncToGitLab();
  }
}

main().catch(async (err) => {
  console.error('[sync] 执行失败:', err.message);
  await appendLog(`ERROR: ${err.message}`);
  process.exit(1);
});
