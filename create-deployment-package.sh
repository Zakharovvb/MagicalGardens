#!/bin/bash

# Создание пакета для локального развертывания филармонического бота
# Версия от 9 июля 2025

echo "🎼 Создание пакета для локального развертывания..."

# Создаем директорию для пакета
PACKAGE_DIR="philharmonic-bot-local"
rm -rf "$PACKAGE_DIR"
mkdir -p "$PACKAGE_DIR"

# Копируем основные файлы проекта
echo "📁 Копирование файлов проекта..."
cp -r server/ "$PACKAGE_DIR/"
cp -r shared/ "$PACKAGE_DIR/"
cp -r client/ "$PACKAGE_DIR/"

# Копируем конфигурационные файлы
cp package.json "$PACKAGE_DIR/"
cp tsconfig.json "$PACKAGE_DIR/"
cp vite.config.ts "$PACKAGE_DIR/"
cp tailwind.config.ts "$PACKAGE_DIR/"
cp postcss.config.js "$PACKAGE_DIR/"
cp drizzle.config.ts "$PACKAGE_DIR/"
cp components.json "$PACKAGE_DIR/"

# Копируем файлы для локального развертывания
cp .env.example "$PACKAGE_DIR/"
cp start.js "$PACKAGE_DIR/"
cp install.sh "$PACKAGE_DIR/"
cp start.bat "$PACKAGE_DIR/"

# Копируем документацию
cp README-LOCAL.md "$PACKAGE_DIR/"
cp LOCAL-DEPLOYMENT.md "$PACKAGE_DIR/"
cp БЫСТРЫЙ-СТАРТ.md "$PACKAGE_DIR/"
cp GOOGLE-TTS-SETUP.md "$PACKAGE_DIR/"

# Создаем README для пакета
cat > "$PACKAGE_DIR/README.md" << 'EOF'
# Телеграм-бот Хабаровской филармонии - Локальное развертывание

Этот пакет содержит полную систему для запуска телеграм-бота филармонии на вашем сервере.

## Возможности бота

- 🎼 Поиск концертов и мероприятий из Google Sheets
- 🎭 Специальные категории: Пушкинская карта, детские мероприятия
- 🎵 Интеллектуальный поиск с синонимами и фильтрами
- 🎪 Каскадные уточнения по месяцам и жанрам
- 🎺 Поиск камерной музыки с точной фильтрацией
- 🎨 Голосовые сообщения с распознаванием речи
- 🎪 Текстовые ответы с TTS (опционально)
- 📞 База знаний с контактами и FAQ

## Быстрый старт

### Linux/macOS
```bash
chmod +x install.sh
./install.sh
```

### Windows
```
start.bat
```

## Подробная документация

- `БЫСТРЫЙ-СТАРТ.md` - Быстрая настройка
- `LOCAL-DEPLOYMENT.md` - Подробная инструкция
- `GOOGLE-TTS-SETUP.md` - Настройка голосовых ответов

## Системные требования

- Node.js 18+ 
- 2GB RAM минимум
- Интернет-соединение для Google Sheets API
- Токен Telegram бота

## Поддержка

При возникновении проблем обращайтесь к документации или администратору системы.
EOF

# Обновляем .env.example с актуальными переменными
cat > "$PACKAGE_DIR/.env.example" << 'EOF'
# Обязательные переменные
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
GOOGLE_SHEETS_ID=your_google_sheets_id_here
GOOGLE_SERVICE_ACCOUNT_EMAIL=your_service_account_email_here
GOOGLE_PRIVATE_KEY="your_private_key_here"

# Опциональные переменные для расширенной функциональности
OPENAI_API_KEY=your_openai_api_key_here
GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account-key.json

# Настройки сервера
PORT=5000
NODE_ENV=production

# Отключение локального бота в разработке (установите true для отключения)
DISABLE_LOCAL_BOT=false

# Административные пользователи (ID через запятую)
ADMIN_USERS=123456789,987654321
EOF

# Создаем обновленный файл package.json для локального развертывания
cat > "$PACKAGE_DIR/package.json" << 'EOF'
{
  "name": "philharmonic-bot-local",
  "version": "2.0.0",
  "description": "Телеграм-бот Хабаровской филармонии - локальное развертывание",
  "main": "start.js",
  "scripts": {
    "start": "node start.js",
    "dev": "npm run start",
    "build": "echo 'Build not required for local deployment'",
    "install-deps": "npm install --production"
  },
  "dependencies": {
    "@google-cloud/text-to-speech": "^5.0.0",
    "@hookform/resolvers": "^3.3.2",
    "@neondatabase/serverless": "^0.9.0",
    "@radix-ui/react-accordion": "^1.1.2",
    "@radix-ui/react-alert-dialog": "^1.0.5",
    "@radix-ui/react-avatar": "^1.0.4",
    "@radix-ui/react-checkbox": "^1.0.4",
    "@radix-ui/react-dialog": "^1.0.5",
    "@radix-ui/react-dropdown-menu": "^2.0.6",
    "@radix-ui/react-label": "^2.0.2",
    "@radix-ui/react-popover": "^1.0.7",
    "@radix-ui/react-progress": "^1.0.3",
    "@radix-ui/react-select": "^2.0.0",
    "@radix-ui/react-separator": "^1.0.3",
    "@radix-ui/react-slot": "^1.0.2",
    "@radix-ui/react-switch": "^1.0.3",
    "@radix-ui/react-tabs": "^1.0.4",
    "@radix-ui/react-toast": "^1.1.5",
    "@radix-ui/react-tooltip": "^1.0.7",
    "@tailwindcss/typography": "^0.5.10",
    "@tailwindcss/vite": "^4.0.0-alpha.15",
    "@tanstack/react-query": "^5.0.0",
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "@types/node-telegram-bot-api": "^0.64.0",
    "@vitejs/plugin-react": "^4.2.0",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.0.0",
    "date-fns": "^3.0.0",
    "dotenv": "^16.3.1",
    "drizzle-orm": "^0.30.0",
    "drizzle-zod": "^0.5.1",
    "express": "^4.18.2",
    "express-session": "^1.17.3",
    "fluent-ffmpeg": "^2.1.2",
    "googleapis": "^129.0.0",
    "lucide-react": "^0.400.0",
    "node-fetch": "^3.3.2",
    "node-telegram-bot-api": "^0.66.0",
    "openai": "^4.28.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-hook-form": "^7.48.0",
    "tailwind-merge": "^2.0.0",
    "tailwindcss": "^3.4.0",
    "tsx": "^4.6.0",
    "typescript": "^5.3.0",
    "vite": "^5.0.0",
    "wav-decoder": "^1.3.0",
    "wouter": "^3.0.0",
    "ws": "^8.14.0",
    "zod": "^3.22.4"
  },
  "devDependencies": {
    "@types/fluent-ffmpeg": "^2.1.24",
    "@types/ws": "^8.5.10",
    "autoprefixer": "^10.4.16",
    "postcss": "^8.4.32"
  },
  "engines": {
    "node": ">=18.0.0"
  },
  "author": "Хабаровская филармония",
  "license": "MIT"
}
EOF

# Создаем обновленный install.sh
cat > "$PACKAGE_DIR/install.sh" << 'EOF'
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
EOF

# Создаем обновленный start.bat для Windows
cat > "$PACKAGE_DIR/start.bat" << 'EOF'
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
EOF

# Создаем обновленный start.js
cat > "$PACKAGE_DIR/start.js" << 'EOF'
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('🎼 Запуск телеграм-бота Хабаровской филармонии');
console.log('Версия: 2.0.0 (9 июля 2025)');
console.log('');

// Проверка .env файла
const envPath = path.join(__dirname, '.env');
if (!fs.existsSync(envPath)) {
    console.log('❌ Файл .env не найден');
    console.log('Создайте файл .env на основе .env.example');
    process.exit(1);
}

// Загрузка переменных окружения
require('dotenv').config();

// Проверка обязательных переменных
const requiredVars = [
    'TELEGRAM_BOT_TOKEN',
    'GOOGLE_SHEETS_ID',
    'GOOGLE_SERVICE_ACCOUNT_EMAIL',
    'GOOGLE_PRIVATE_KEY'
];

const missingVars = requiredVars.filter(varName => !process.env[varName]);
if (missingVars.length > 0) {
    console.log('❌ Не хватает обязательных переменных окружения:');
    missingVars.forEach(varName => console.log(`  - ${varName}`));
    console.log('');
    console.log('Настройте эти переменные в файле .env');
    process.exit(1);
}

console.log('✅ Все обязательные переменные настроены');

// Функция перезапуска с обработкой ошибок
function startBot() {
    console.log('🚀 Запуск сервера...');
    
    const serverProcess = spawn('node', ['--loader', 'tsx/esm', 'server/index.ts'], {
        stdio: 'inherit',
        env: { ...process.env, NODE_ENV: 'production' }
    });

    serverProcess.on('error', (error) => {
        console.error('❌ Ошибка запуска сервера:', error);
        setTimeout(() => {
            console.log('🔄 Перезапуск через 5 секунд...');
            startBot();
        }, 5000);
    });

    serverProcess.on('exit', (code, signal) => {
        if (code !== 0) {
            console.error(`❌ Сервер завершился с кодом ${code}`);
            if (signal) {
                console.error(`Сигнал: ${signal}`);
            }
            setTimeout(() => {
                console.log('🔄 Перезапуск через 10 секунд...');
                startBot();
            }, 10000);
        }
    });

    // Обработка сигналов для корректного завершения
    process.on('SIGINT', () => {
        console.log('📴 Получен сигнал SIGINT, завершение работы...');
        serverProcess.kill('SIGINT');
    });

    process.on('SIGTERM', () => {
        console.log('📴 Получен сигнал SIGTERM, завершение работы...');
        serverProcess.kill('SIGTERM');
    });
}

// Запуск бота
startBot();
EOF

# Создаем обновленный БЫСТРЫЙ-СТАРТ.md
cat > "$PACKAGE_DIR/БЫСТРЫЙ-СТАРТ.md" << 'EOF'
# Быстрый старт - Телеграм-бот филармонии

## Минимальная настройка (5 минут)

### 1. Установка зависимостей

**Linux/macOS:**
```bash
chmod +x install.sh
./install.sh
```

**Windows:**
```
start.bat
```

### 2. Настройка бота

1. **Получите токен бота:**
   - Напишите @BotFather в Telegram
   - Создайте нового бота: `/newbot`
   - Сохраните токен

2. **Настройте Google Sheets:**
   - Создайте Google Таблицу с событиями
   - Получите ID таблицы из URL
   - Настройте сервисный аккаунт Google

3. **Настройте .env файл:**
```env
TELEGRAM_BOT_TOKEN=ваш_токен_бота
GOOGLE_SHEETS_ID=id_вашей_таблицы
GOOGLE_SERVICE_ACCOUNT_EMAIL=email@project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

### 3. Запуск

```bash
npm start
```

## Структура Google Sheets

### Основная таблица ("Актуальный текущий репертуар")
| A | B | C | D | E | F | G | H | I | J | K |
|---|---|---|---|---|---|---|---|---|---|---|
| Название | Дата | Время | Коллектив | Место | Билеты | Цена | Афиша | Возраст | Ссылка | Описание |

### Дополнительные листы
- "Pushkin Card" - события по Пушкинской карте
- "Детские концерты" - детские мероприятия

## Функции бота

- 🎼 Поиск концертов по названию/артисту
- 📅 Поиск по датам ("сегодня", "завтра", "выходные")
- 🎭 Специальные категории (Пушкинская карта, детские)
- 🎵 Поиск по жанрам (рок, джаз, классика, камерная музыка)
- 🎪 Каскадные уточнения (месяц → жанр → события)
- 🎺 Голосовые сообщения (опционально)
- 📞 Контакты и FAQ

## Готово!

Ваш бот должен работать и отвечать на сообщения в Telegram.

Для расширенной настройки см. `LOCAL-DEPLOYMENT.md`
EOF

# Создаем архив
echo "📦 Создание архива..."
tar -czf "${PACKAGE_DIR}.tar.gz" "$PACKAGE_DIR"

echo "✅ Пакет создан: ${PACKAGE_DIR}.tar.gz"
echo "📁 Директория: $PACKAGE_DIR"
echo
echo "Пакет содержит:"
echo "- Весь код проекта с последними обновлениями"
echo "- Исправленную систему камерной музыки"
echo "- Обновленные скрипты установки"
echo "- Подробную документацию"
echo "- Готовые конфигурационные файлы"
echo
echo "Для развертывания:"
echo "1. Распакуйте архив на целевом сервере"
echo "2. Выполните install.sh (Linux/macOS) или start.bat (Windows)"
echo "3. Настройте .env файл"
echo "4. Запустите: npm start"