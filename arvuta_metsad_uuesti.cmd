@echo off
rem Huuf: arvutab kogu Eesti metsa hinde uuesti (mulla ja niiskuse parandused). U 1 tund.
rem Katkestuse jarel kaivita uuesti, see jatkab poolelt teelt. Midagi ei avaldata.
cd /d "%~dp0"
uv run python -I skriptid/eesti.py --uuesti 2026-12-22T19:00 || goto viga
uv run python -I skriptid/eksport_eesti.py || goto viga
uv run python -I skriptid/kontroll.py || goto viga
echo VALMIS. Vaata kaarti (ava_kaart.cmd). Avaldamiseks kaivita avalda_parandused.cmd.
pause
exit /b 0
:viga
echo Midagi laks valesti. Kopeeri ulalolev tekst Claudele.
pause
exit /b 1
