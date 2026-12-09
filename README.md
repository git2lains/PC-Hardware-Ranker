# PC-Hardware-Ranker

纯静态架构（免疫 DDoS 账单风险，可直接部署于 Cloudflare Pages）的 PC 硬件天梯图、自定义性价比榜与 U 显匹配度检测系统。

## 核心功能

1. **CPU 天梯图**：收录 TopCPU 公开榜 Cinebench R23 单核 / 多核跑分，支持按多核、单核或「游戏加权分 C」排行，自动识别 AMD X3D 系列并标记 `×1.25` 缓存加成。
2. **GPU 天梯图**：收录 3DMark Time Spy Graphics Score 显卡跑分榜，支持厂商过滤与容错搜索（如 `4070s`、`7900xtx`）。
3. **自定义性价比榜**：分设 CPU 榜（可选游戏加权分 / R23 多核 / R23 单核）与 GPU 榜；用户自行搜索型号并填写实时到手价（元），按「每百元跑分」实时计算性价比并保存在浏览器 `localStorage`。
4. **U 显匹配度检测（相对平衡指数 + 绝对算力评级）**：
   - **Step 1**：$C = \text{R23单核} + (\text{R23多核} \div 20)$（X3D 系列额外 $\times 1.25$）
   - **Step 2**：显卡分数 $G =$ 3DMark Time Spy Graphics Score
   - **Step 3**：分辨率系数 $R$（`1080P: 4.5`、`1440P 2K: 6.0`、`2160P 4K: 10.0`）
   - **Step 4**：基础平衡比 $B = \frac{G}{C \times R}$
   - **Step 5**：高低差指数 $I \in [-1.0, 1.0]$（$B \ge 1$ 时 $I = 1 - \frac{1}{B}$；$B < 1$ 时 $I = B - 1$）
   - **绝对能力评估与双弱预警**：结合目标分辨率评估 CPU/GPU 5 档绝对战力，识别“表面比例均衡但绝对算力双弱”的配置陷阱。
5. **本地自定义改分与一键还原**：任意型号均可在天梯图中修改跑分并实时联动所有榜单与检测结果，全部保存在浏览器 `localStorage`，支持单条还原与顶部一键全部还原。

## 本地开发与校验

```bash
# 安装依赖
npm install

# 拉取并清洗最新 TopCPU 基准数据，有变更时自动提交并推送至 GitLab
npm run update-data

# 仅更新本地 public/data/hardware.json（不触发 git commit / push）
npm run update-data:local

# 启动本地开发服务器
npm run dev

# 运行单元测试
npm test

# 生产构建检查
npm run build
```

## Cloudflare Pages 部署说明

本仓库为 **100% 纯静态前端构建**，无需任何 KV、R2、Workers 或环境变量，即可彻底免除被恶意刷流量导致的请求/存储账单风险：

- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Build output directory**: `dist`

## 本地 Windows 任务计划程序定时同步 GitLab（7 / 14 天周期）

项目内置了智能增量同步脚本 [`scripts/sync-gitlab.mjs`](scripts/sync-gitlab.mjs) 与 Windows 任务计划程序专用入口 [`scripts/sync-gitlab.bat`](scripts/sync-gitlab.bat)：

- **自动防误覆写**：解析结果若低于安全阈值（CPU < 500 或 GPU < 400）或遇到异常，直接终止且不覆盖旧文件。
- **零垃圾 Commit**：仅当硬件型号或跑分与仓库现有 `public/data/hardware.json` 存在实质差异时才提交并 `git push` 到 GitLab 触发 Pages 自动构建；若上次提交后推送中断会自动补推。
- **独立目录与日志**：`.bat` 脚本会自动切换至仓库根目录、注入本机 `Node / Git / OpenSSH` 路径，并将运行记录输出到 `logs/task-runner.log`。

### 图形界面配置步骤（任务计划程序 -> 创建任务）

1. **常规**：填写任务名称（如 `PC-Hardware-Ranker 自动同步`），勾选 `只在用户登录时运行`（确保可读取当前用户的 `~/.ssh` 私钥）。
2. **触发器 -> 新建**：选择 `按预定计划 -> 每天`，将 `每隔` 设为 `7` 或 `14` 天（时间可设在常用开机时段或任意时间）。
3. **操作 -> 新建（启动程序）**：
   - **程序或脚本(P)**：点击 `浏览(R)...` 选择 `scripts\sync-gitlab.bat`（完整路径：`d:\lains\Desktop\PC-Hardware-Ranker\scripts\sync-gitlab.bat`）
   - **添加参数(可选)(A)**：留空
   - **起始于(可选)(T)**：`d:\lains\Desktop\PC-Hardware-Ranker`（可留空，脚本已内置自动切换）
4. **条件**：勾选 `只有在以下网络连接可用时才启动 -> 任何连接`；建议取消勾选 `只有在计算机使用交流电源时才启动此任务`（笔记本用电池也可运行）。
5. **设置**：勾选 `允许按需运行任务` 与 **`如果过了计划开始时间，立即启动任务`**（即使关机错过周期，下次开机联网也会自动补跑）。

> 如希望静默运行不弹出命令行黑框，可将「程序或脚本」填为 `D:\Programs\Nodejs\node.exe`（或 `wscript` 包装），或者直接在「操作」中保持使用 `.bat` 并配合「常规 -> 隐藏」/独立服务运行。使用自动推送前，请确保本地已配置好 GitLab 免密推送凭据（SSH Key）。

## 数据来源

- CPU R23 单核：https://www.topcpu.net/cpu-r/cinebench-r23-single-core
- CPU R23 多核：https://www.topcpu.net/cpu-r/cinebench-r23-multi-core
- GPU 3DMark Time Spy：https://www.topcpu.net/gpu-r/3dmark-time-spy

## 作者主页

- 个人网站：[https://git2lains.github.io/personal-site](https://git2lains.github.io/personal-site)
