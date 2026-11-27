param(
    [ValidateRange(1, 365)]
    [int]$IntervalDays = 14,
    [string]$TaskName = "PCHardwareRankerSync",
    [switch]$Unregister
)

$ErrorActionPreference = "Stop"

if ($Unregister) {
    $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($null -eq $existing) {
        Write-Host "未找到计划任务 '$TaskName'，无需卸载。" -ForegroundColor Yellow
        exit 0
    }
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "已成功卸载计划任务 '$TaskName'。" -ForegroundColor Green
    exit 0
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$NodeCmd = (Get-Command node -ErrorAction Stop).Source
$ScriptPath = Join-Path $RepoRoot "scripts\sync-gitlab.mjs"

if (-not (Test-Path $ScriptPath)) {
    throw "未找到同步脚本: $ScriptPath"
}

$Action = New-ScheduledTaskAction `
    -Execute $NodeCmd `
    -Argument "`"$ScriptPath`"" `
    -WorkingDirectory $RepoRoot

# 每天凌晨 03:30 触发检查，间隔 IntervalDays 天执行一次
$Trigger = New-ScheduledTaskTrigger -Daily -At "03:30" -DaysInterval $IntervalDays

# 关键配置：关机错过时间点后，下次开机联网即自动补跑
$Settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -RunOnlyIfNetworkAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 10) `
    -MultipleInstances IgnoreNew

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $Action `
    -Trigger $Trigger `
    -Settings $Settings `
    -Description "每 $IntervalDays 天抓取 TopCPU 最新跑分并在有变更时自动推送至 GitLab（错过则开机补跑）" `
    -Force | Out-Null

Write-Host "已注册 Windows 计划任务 '$TaskName'：" -ForegroundColor Green
Write-Host "  - 仓库目录: $RepoRoot"
Write-Host "  - 执行间隔: 每 $IntervalDays 天 03:30（若关机错过，将在下次开机联网后自动补跑）"
Write-Host "  - 立即测试运行命令: Start-ScheduledTask -TaskName '$TaskName'"
Write-Host "  - 卸载命令: powershell -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Unregister"
