@echo off
setlocal EnableExtensions

chcp 65001 >nul
cd /d "%~dp0.."
if errorlevel 1 exit /b 1

set "PATH=%PATH%;D:\Programs\Nodejs;D:\Programs\Git\cmd;C:\Windows\System32\OpenSSH"

if not exist "logs" mkdir "logs"
set "LOG_FILE=%CD%\logs\task-runner.log"
set "TMP_LOG=%CD%\logs\task-runner.tmp"

>> "%LOG_FILE%" echo ==================================================
>> "%LOG_FILE%" echo [%DATE% %TIME%] Start sync-gitlab.mjs %*

where node >nul 2>&1
if errorlevel 1 (
    >> "%LOG_FILE%" echo [ERROR] node.exe not found in PATH.
    echo [ERROR] node.exe not found in PATH.
    exit /b 9009
)

where git >nul 2>&1
if errorlevel 1 (
    >> "%LOG_FILE%" echo [ERROR] git.exe not found in PATH.
    echo [ERROR] git.exe not found in PATH.
    exit /b 9009
)

node "%~dp0sync-gitlab.mjs" %* > "%TMP_LOG%" 2>&1
set "EXIT_CODE=%ERRORLEVEL%"

if exist "%TMP_LOG%" (
    type "%TMP_LOG%"
    type "%TMP_LOG%" >> "%LOG_FILE%"
    del /f /q "%TMP_LOG%" >nul 2>&1
)

>> "%LOG_FILE%" echo [%DATE% %TIME%] Exit code: %EXIT_CODE%
exit /b %EXIT_CODE%