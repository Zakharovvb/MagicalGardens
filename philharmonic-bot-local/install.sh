#!/bin/bash

echo "🎼 Установка телеграм-бота Хабаровской филармонии"
echo "Версия: 2.0.0 (9 июля 2025)"
echo

# Проверка Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js не найден. Установите Node.js 18+ с https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Требуется Node.js 18+. Текущая версия: $(node --version)"
    exit 1
fi

echo "✅ Node.js найден: $(node --version)"

# Проверка npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm не найден. Установите npm"
    exit 1
fi

echo "✅ npm найден: $(npm --version)"

# Установка зависимостей
echo "📦 Установка зависимостей..."
npm install --production

if [ $? -ne 0 ]; then
    echo "❌ Ошибка установки зависимостей"
    exit 1
fi

# Создание .env файла
if [ ! -f ".env" ]; then
    echo "📝 Создание .env файла..."
    cp .env.example .env
    echo "⚠️  Не забудьте настроить переменные в файле .env"
fi

# Создание systemd сервиса (опционально)
if command -v systemctl &> /dev/null; then
    echo "🔧 Создание systemd сервиса..."
    
    cat > philharmonic-bot.service << EOL
[Unit]
Description=Philharmonic Telegram Bot
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$(pwd)
Environment=NODE_ENV=production
ExecStart=$(which node) start.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOL

    echo "Systemd сервис создан: philharmonic-bot.service"
    echo "Для установки выполните:"
    echo "  sudo cp philharmonic-bot.service /etc/systemd/system/"
    echo "  sudo systemctl enable philharmonic-bot"
    echo "  sudo systemctl start philharmonic-bot"
fi

echo
echo "🎉 Установка завершена!"
echo
echo "Следующие шаги:"
echo "1. Настройте переменные в файле .env"
echo "2. Получите токен Telegram бота от @BotFather"
echo "3. Настройте доступ к Google Sheets"
echo "4. Запустите: npm start"
echo
echo "Документация:"
echo "- БЫСТРЫЙ-СТАРТ.md - быстрая настройка"
echo "- LOCAL-DEPLOYMENT.md - подробная инструкция"
echo "- GOOGLE-TTS-SETUP.md - настройка голосовых ответов"
echo
