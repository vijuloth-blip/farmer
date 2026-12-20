@echo off
cd /d "%~dp0local-preview-server"
echo Starting Smart Krishi Local Full-Stack Preview Server on http://localhost:8080 ...
python server.py
pause
