@echo off
chcp 65001 >nul
echo ==========================================
echo    HireSmart - Startup Script
echo ==========================================
echo.

:: Check if Python is available
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH
    exit /b 1
)

:: Check if Node.js is available
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH
    exit /b 1
)

echo [1/4] Checking AI Engine dependencies...
cd /d "%~dp0hs\ai_engine"
python -c "import flask, flask_cors, sklearn, numpy" >nul 2>&1
if errorlevel 1 (
    echo    Installing AI Engine dependencies...
    pip install -r requirements.txt
) else (
    echo    AI Engine dependencies OK
)

echo.
echo [2/4] Checking Backend dependencies...
cd /d "%~dp0hs\backend"
if not exist "node_modules" (
    echo    Installing Backend dependencies...
    npm install
) else (
    echo    Backend dependencies OK
)

echo.
echo [3/4] Starting AI Engine on port 5002...
start "HireSmart AI Engine" cmd /k "cd /d "%~dp0hs\ai_engine" && echo Starting AI Engine... && python app.py"
timeout /t 2 /nobreak >nul

echo [4/4] Starting Backend Server on port 5001...
start "HireSmart Backend" cmd /k "cd /d "%~dp0hs\backend" && echo Starting Backend Server... && node server.js"
timeout /t 2 /nobreak >nul

echo.
echo ==========================================
echo    All services started successfully!
echo ==========================================
echo.
echo  AI Engine:    http://localhost:5002
echo  Backend API:  https://hirewithai-bend.onrender.com
echo.
echo  Frontend:     Open hs/frontend/recruiter/screen-resumes.html
echo.
echo  Press any key to open the screening page...
pause >nul
start "" "%~dp0hs\frontend\recruiter\screen-resumes.html"

