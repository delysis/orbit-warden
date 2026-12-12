@echo off
setlocal
pushd "%~dp0" || exit /b 1
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo To build the source, install Node.js 24 LTS from https://nodejs.org/ and open this file again.
  echo To play without installing anything, open Orbit Warden.html from the game download.
  goto :problem
)
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 (
  echo Install Node.js 24 LTS or newer, then open this file again.
  goto :problem
)
if not exist "node_modules\.bin\esbuild.cmd" goto :install
fc /b "package-lock.json" "node_modules\.orbit-warden-lock.json" >nul 2>nul
if not errorlevel 1 goto :build
:install
call npm.cmd ci
if errorlevel 1 goto :problem
copy /Y "package-lock.json" "node_modules\.orbit-warden-lock.json" >nul
if errorlevel 1 goto :problem
:build
call npm.cmd run build
if errorlevel 1 goto :problem
if /I not "%~1"=="--no-open" start "" "%CD%\dist\index.html"
popd
exit /b 0
:problem
echo.
echo The game was not rebuilt. The message above explains which step needs attention.
if /I not "%~1"=="--no-open" pause
popd
exit /b 1
