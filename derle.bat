@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title Gunes Sistemi Uzay-Zaman Simulasyonu - tek dosya EXE derleme

rem ===========================================================================
rem  Gunes Sistemi Uzay-Zaman Simulasyonu (Electron)
rem
rem  Bu dosyaya CIFT TIKLAYIN. Sonuc:  dist\GunesSistemiSimulasyonu.exe
rem  Tasinabilir tek dosya: kurulum yok, Node.js gerektirmez.
rem
rem  Gereksinim (yalnizca DERLEME icin): Node.js LTS -> https://nodejs.org
rem ===========================================================================

set "AD=GunesSistemiSimulasyonu"

echo.
echo   ==========================================================
echo     Gunes Sistemi Uzay-Zaman Simulasyonu  -  tek dosya .exe derleniyor
echo   ==========================================================
echo.

where npm >nul 2>nul
if errorlevel 1 (
  echo   [HATA] Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurun.
  goto hata_son
)

echo   [1/3] Bagimliliklar kuruluyor... ^(ilk seferde ~300 MB indirilir^)
call npm install --no-audit --no-fund
if errorlevel 1 goto hata

echo   [2/3] Tasinabilir .exe uretiliyor... ^(birkac dakika surebilir^)
call npx --yes electron-builder --win portable --x64 ^
  -c.compression=maximum ^
  -c.directories.output=dist ^
  -c.portable.artifactName=%AD%.exe ^
  -c.win.signAndEditExecutable=false
if errorlevel 1 goto hata

if not exist "dist\%AD%.exe" (
  echo   [HATA] dist\%AD%.exe olusmadi. dist klasorunun icerigi:
  dir /b "dist"
  goto hata_son
)

echo   [3/3] Ara dosyalar temizleniyor...
if exist "dist\win-unpacked" rmdir /s /q "dist\win-unpacked"
del /q "dist\*.blockmap" 2>nul
del /q "dist\builder-*.yml" 2>nul

for %%F in ("dist\%AD%.exe") do set "BAYT=%%~zF"
set /a MB=%BAYT%/1048576

echo.
echo   ==========================================================
echo     TAMAM   -^>  dist\%AD%.exe   (%MB% MB)
echo   ==========================================================
echo.
echo   Tek dosya. Baska bir Windows bilgisayara kopyalayip dogrudan
echo   calistirabilirsiniz. Ilk acilis birkac saniye surer.
echo.
if not "%DERLE_SESSIZ%"=="1" pause
exit /b 0

:hata
echo.
echo   [HATA] Islem basarisiz oldu. Yukaridaki son satirlar nedeni gosterir.
:hata_son
echo.
if not "%DERLE_SESSIZ%"=="1" pause
exit /b 1
