@echo off
title Telegram Bot Philharmonic

echo ====================================
echo    TELEGRAM BOT ФИЛАРМОНИИ
echo ====================================
echo.

REM Проверка Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js не найден!
    echo Скачайте и установите Node.js с https://nodejs.org
    pause
    exit /b 1
)

echo [INFO] Node.js найден: 
node --version

REM Проверка зависимостей
if not exist "node_modules" (
    echo [INFO] Установка зависимостей...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Ошибка установки зависимостей
        pause
        exit /b 1
    )
)

REM Проверка .env файла
if not exist ".env" (
    echo [WARNING] Файл .env не найден
    if exist ".env.example" (
        echo [INFO] Копирование .env.example в .env
        copy .env.example .env
        echo [WARNING] Необходимо заполнить .env файл!
        echo [WARNING] Как минимум укажите TELEGRAM_BOT_TOKEN
        pause
    ) else (
        echo [ERROR] Не найден .env.example
        pause
        exit /b 1
    )
)

REM Проверка токена бота
findstr /C:"ВАШ_ТОКЕН_БОТА_ЗДЕСЬ" .env >nul 2>&1
if %errorlevel% equ 0 (
    echo [ERROR] Необходимо указать токен бота в .env файле!
    echo [INFO] Получите токен у @BotFather в Telegram
    echo [INFO] Откройте .env файл и замените ВАШ_ТОКЕН_БОТА_ЗДЕСЬ на реальный токен
    pause
    exit /b 1
)

echo [SUCCESS] Конфигурация в порядке
echo.

REM Выбор режима запуска
echo Выберите режим запуска:
echo 1. Разработка (с автоперезагрузкой)
echo 2. Продакшн
echo.
set /p choice="Введите номер (1 или 2): "

if "%choice%"=="1" (
    echo [INFO] Запуск в режиме разработки...
    echo [INFO] Нажмите Ctrl+C для остановки
    call npm run dev
) else if "%choice%"=="2" (
    echo [INFO] Запуск в продакшн режиме...
    call npm start
) else (
    echo [ERROR] Неверный выбор
    pause
    exit /b 1
)

echo.
echo [INFO] Бот остановлен
pause