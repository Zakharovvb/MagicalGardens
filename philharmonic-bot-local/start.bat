@echo off
echo 🎼 Телеграм-бот Хабаровской филармонии
echo Версия: 2.0.0 (9 июля 2025)
echo.

REM Проверка Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js не найден. Установите Node.js 18+ с https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js найден
node --version

REM Проверка npm
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ npm не найден. Установите npm
    pause
    exit /b 1
)

echo ✅ npm найден
npm --version

REM Установка зависимостей
if not exist "node_modules" (
    echo 📦 Установка зависимостей...
    npm install --production
    if %errorlevel% neq 0 (
        echo ❌ Ошибка установки зависимостей
        pause
        exit /b 1
    )
)

REM Создание .env файла
if not exist ".env" (
    echo 📝 Создание .env файла...
    copy .env.example .env
    echo ⚠️  Не забудьте настроить переменные в файле .env
)

REM Запуск бота
echo 🚀 Запуск бота...
npm start

if %errorlevel% neq 0 (
    echo ❌ Ошибка запуска бота
    pause
    exit /b 1
)

pause
