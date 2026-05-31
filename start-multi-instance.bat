@echo off
chcp 65001 >nul
echo ============================================
echo   活性污泥模拟系统 - 多实例启动脚本
echo ============================================
echo.

echo [1/3] 清理旧进程...
taskkill /F /IM node.exe 2>nul
timeout /t 2 /nobreak >nul

echo [2/3] 启动后端实例...
start "node-1" cmd /k "set INSTANCE_ID=node-1&& set PORT=3001&& npm start"
start "node-2" cmd /k "set INSTANCE_ID=node-2&& set PORT=3002&& npm start"
start "node-3" cmd /k "set INSTANCE_ID=node-3&& set PORT=3003&& npm start"

echo [3/3] 等待实例启动...
timeout /t 3 /nobreak >nul

echo.
echo ============================================
echo   服务已启动！
echo ============================================
echo.
echo   实例列表:
echo     - node-1: http://localhost:3001
echo     - node-2: http://localhost:3002
echo     - node-3: http://localhost:3003
echo.
echo   健康检查:
echo     - http://localhost:3001/health
echo     - http://localhost:3002/health
echo     - http://localhost:3003/health
echo.
echo   Nginx配置: nginx.conf (端口80)
echo   如需使用Nginx，请确保已安装并加载配置
echo.
echo ============================================
pause
