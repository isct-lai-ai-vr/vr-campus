@echo off
rem Preview the whole site (landing page + rooms) at http://localhost:8080/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Root "%~dp0.." -Open
pause
