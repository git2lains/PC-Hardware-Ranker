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
const DRY_RUN = args.has('--dry-run');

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

/**
 * Summarize added and score-modified CPU/GPU counts for commit message clarity.
 */
function summarizeChanges(oldData, newData) {
  if (!oldData) {
    return `CPU +${newData.cpus.length}/~0, GPU +${newData.gpus.length}/~0`;
  }

  const oldCpuMap = new Map(oldData.cpus.map((c) => [c.id, c]));
  const oldGpuMap = new Map(oldData.gpus.map((g) => [g.id, g]));

  let cpuAdded = 0;
  let cpuUpdated = 0;
  for (const c of newData.cpus) {
    const prev = oldCpuMap.get(c.id);
    if (!prev) {
      cpuAdded++;
    } else if (
      prev.singleCore !== c.singleCore ||
      prev.multiCore !== c.multiCore ||
      prev.isX3D !== c.isX3D ||
      prev.name !== c.name
    ) {
      cpuUpdated++;
    }
  }

  let gpuAdded = 0;
  let gpuUpdated = 0;
  for (const g of newData.gpus) {
    const prev = oldGpuMap.get(g.id);
    if (!prev) {
      gpuAdded++;
    } else if (prev.timeSpy !== g.timeSpy || prev.name !== g.name) {
      gpuUpdated++;
    }
  }

  return `CPU +${cpuAdded}/~${cpuUpdated}, GPU +${gpuAdded}/~${gpuUpdated}`;
}

async function runGit(gitArgs) {
  const extraPaths = [
    'D:\\Programs\\Git\\cmd',
    'D:\\Programs\\Nodejs',
    'C:\\Windows\\System32\\OpenSSH',
  ];
  const currentPath = process.env.PATH || '';
  const mergedPath = [currentPath, ...extraPaths].filter(Boolean).join(path.delimiter);
  const env = {
    ...process.env,
    PATH: mergedPath,
    GIT_TERMINAL_PROMPT: '0',
    GIT_SSH_COMMAND:
      process.env.GIT_SSH_COMMAND ||
      'ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15',
  };
  return execFileAsync('git', gitArgs, { cwd: ROOT_DIR, env });
}

async function getRemoteAndBranch() {
  let branch = 'main';
  try {
    const { stdout } = await runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
    const detected = stdout.trim();
    if (detected && detected !== 'HEAD') {
      branch = detected;
    }
  } catch {
    // Fallback to main
  }

  let remoteName = null;
  let remoteUrl = null;
  try {
    const { stdout: remotesOut } = await runGit(['remote']);
    const remotes = remotesOut
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (remotes.includes('origin')) {
      remoteName = 'origin';
    } else if (remotes.length > 0) {
      remoteName = remotes[0];
    }

    if (remoteName) {
      const { stdout: urlOut } = await runGit(['remote', 'get-url', remoteName]);
      remoteUrl = urlOut.trim();
    }
  } catch {
    // Ignore remote detection failure
  }

  return { branch, remoteName, remoteUrl };
}

async function syncToGitLab(changeSummary, { dryRun = false } = {}) {
  try {
    await runGit(['rev-parse', '--is-inside-work-tree']);
  } catch {
    console.warn('[sync-gitlab] 当前目录尚未初始化 Git 仓库，跳过 Git 提交与推送。');
    if (!dryRun) await appendLog('Skipped git push: not a git repository.');
    return;
  }

  const { branch, remoteName, remoteUrl } = await getRemoteAndBranch();
  const { stdout: statusOut } = await runGit([
    'status',
    '--porcelain',
    '--',
    'public/data/hardware.json',
  ]);
  const hasUncommittedData = Boolean(statusOut.trim());

  let aheadCount = 0;
  let behindCount = 0;
  if (remoteName) {
    try {
      await runGit(['fetch', remoteName, branch]);
      const { stdout: aheadOut } = await runGit([
        'rev-list',
        '--count',
        `${remoteName}/${branch}..HEAD`,
      ]);
      const { stdout: behindOut } = await runGit([
        'rev-list',
        '--count',
        `HEAD..${remoteName}/${branch}`,
      ]);
      aheadCount = Number(aheadOut.trim()) || 0;
      behindCount = Number(behindOut.trim()) || 0;
    } catch {
      // Remote branch may not exist yet or network check failed
    }
  }

  if (dryRun) {
    console.log(
      `[dry-run] Git 状态预检 -> 分支: ${branch} | 远端: ${remoteName ? `${remoteName} (${remoteUrl})` : '未配置'} | 待提交 JSON 变更: ${hasUncommittedData ? '是' : '否'} | 本地未推送提交: ${aheadCount} | 远端领先提交: ${behindCount}`
    );
    return;
  }

  if (!hasUncommittedData && aheadCount === 0) {
    console.log('[sync-gitlab] 工作区与远端均已同步，无需 commit 或 push。');
    return;
  }

  if (hasUncommittedData) {
    const dateTag = new Date().toISOString().slice(0, 10);
    const summaryPart = changeSummary ? ` | ${changeSummary}` : '';
    const commitMsg = `chore(data): update hardware scores (${dateTag}${summaryPart})`;

    await runGit(['add', 'public/data/hardware.json']);
    await runGit(['commit', '-m', commitMsg]);
    console.log(`[sync-gitlab] 已创建本地提交: ${commitMsg}`);
    await appendLog(`Committed public/data/hardware.json: ${commitMsg}`);
  } else {
    console.log(`[sync-gitlab] 检测到本地存在 ${aheadCount} 个待推送提交，继续执行推送...`);
  }

  if (!remoteName) {
    console.warn('[sync-gitlab] 未配置 Git 远程仓库，已完成本地 commit，跳过 push。');
    await appendLog('Committed locally; skipped git push (no remote configured).');
    return;
  }

  try {
    if (behindCount > 0) {
      console.log(`[sync-gitlab] 远端 ${remoteName}/${branch} 领先 ${behindCount} 个提交，正在 rebase 对齐...`);
      await runGit(['pull', '--rebase', '--autostash', remoteName, branch]);
    }

    await runGit(['push', remoteName, branch]);
    const { stdout: hashOut } = await runGit(['rev-parse', '--short', 'HEAD']);
    const shortHash = hashOut.trim();
    console.log(
      `[sync-gitlab] 已成功推送至 ${remoteName}/${branch} (${shortHash}) -> ${remoteUrl}`
    );
    await appendLog(`Pushed ${shortHash} to ${remoteName}/${branch} (${remoteUrl}).`);
  } catch (error) {
    console.error('[sync-gitlab] Git 同步/推送失败:', error.message);
    await appendLog(`Git push failed: ${error.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  if (!DRY_RUN) {
    await appendLog('Task started.');
  }
  console.log(
    `[sync] 正在并发拉取 TopCPU 基准榜单...${DRY_RUN ? ' (DRY-RUN 预演模式)' : ''}`
  );
  const [singleHtml, multiHtml, gpuHtml] = await Promise.all([
    fetchWithRetry(DATA_SOURCES.cpuSingle),
    fetchWithRetry(DATA_SOURCES.cpuMulti),
    fetchWithRetry(DATA_SOURCES.gpuTimeSpy),
  ]);

  const { cpus, gpus } = buildHardwareDataset(singleHtml, multiHtml, gpuHtml);
  validateDataset({ cpus, gpus });

  const normalizedCore = JSON.stringify({ cpus, gpus });
  let parsedOld = null;
  let previousCore = null;

  try {
    const rawOld = await fs.readFile(OUTPUT_PATH, 'utf8');
    parsedOld = JSON.parse(rawOld);
    if (Array.isArray(parsedOld.cpus) && Array.isArray(parsedOld.gpus)) {
      previousCore = JSON.stringify({ cpus: parsedOld.cpus, gpus: parsedOld.gpus });
    }
  } catch {
    // First-time generation
  }

  const changeSummary = summarizeChanges(parsedOld, { cpus, gpus });

  if (!FORCE && previousCore === normalizedCore) {
    console.log(
      `[sync] 跑分数据无变化（CPU ${cpus.length} 款，GPU ${gpus.length} 款），跳过重写 JSON。`
    );
    if (!DRY_RUN) {
      await appendLog(`No data changes (${cpus.length} CPUs, ${gpus.length} GPUs).`);
    }
    if (!NO_GIT) {
      await syncToGitLab('pending local sync', { dryRun: DRY_RUN });
    }
    return;
  }

  if (DRY_RUN) {
    console.log(
      `[dry-run] 检测到跑分变更 (${changeSummary})，共 ${cpus.length} 款 CPU，${gpus.length} 款 GPU（未写入磁盘）。`
    );
    if (!NO_GIT) {
      await syncToGitLab(changeSummary, { dryRun: true });
    }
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
    `[sync] 已更新 ${path.relative(ROOT_DIR, OUTPUT_PATH)}：共 ${cpus.length} 款 CPU，${gpus.length} 款 GPU (${changeSummary})。`
  );
  await appendLog(`Updated hardware.json (${cpus.length} CPUs, ${gpus.length} GPUs | ${changeSummary}).`);

  if (!NO_GIT) {
    await syncToGitLab(changeSummary);
  }
}

main().catch(async (err) => {
  console.error('[sync] 执行失败:', err.message);
  if (!DRY_RUN) {
    await appendLog(`ERROR: ${err.message}`);
  }
  process.exit(1);
});
