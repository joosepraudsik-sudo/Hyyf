@echo off
rem Huuf: saadab kaardiandmed (haru andmed) ja koodi (main) GitHubi. Seejarel vajuta GitHubis Run workflow.
cd /d "%~dp0"
set HARU=
for /f "delims=" %%b in ('git symbolic-ref --short HEAD') do set HARU=%%b
if not "%HARU%"=="main" (echo Praegune haru: "%HARU%", peab olema main. & goto viga)
echo 1/3 Salvestan koodi...
git add -u || goto viga
git add leht/404.html leht/vendor avalda_parandused.cmd arvuta_metsad_uuesti.cmd || goto viga
git diff --cached --quiet || git commit -m "Mushroom time v2 from public finds, review fixes, no personal spots" || goto viga
echo 2/3 Kaardiandmed ilma isiklike kohtadeta (u 170 MB, votab aega)...
uv run python -I skriptid/avalda_andmed.py andmed || goto viga
echo 3/3 Kood...
git push origin main || goto viga
start "" "https://github.com/joosepraudsik-sudo/Hyyf/actions/workflows/paevane.yml"
echo VALMIS. Vajuta avanenud GitHubi lehel "Run workflow", siis uueneb leht kohe. Muidu homme hommikul.
pause
exit /b 0
:viga
echo Midagi laks valesti. Kopeeri ulalolev tekst Claudele.
pause
exit /b 1
