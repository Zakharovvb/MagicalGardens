#!/bin/bash

# Скрипт создания пакета для развертывания на Beget
echo "🚀 Создание пакета для развертывания Telegram бота филармонии..."

# Создаем временную директорию для пакета
PACKAGE_DIR="philharmonic-bot-beget"
rm -rf $PACKAGE_DIR
mkdir -p $PACKAGE_DIR

echo "📦 Копирование файлов проекта..."

# Копируем основные файлы проекта
cp -r client $PACKAGE_DIR/
cp -r server $PACKAGE_DIR/
cp -r shared $PACKAGE_DIR/

# Копируем конфигурационные файлы
cp package.json $PACKAGE_DIR/
cp package-lock.json $PACKAGE_DIR/
cp tsconfig.json $PACKAGE_DIR/
cp vite.config.ts $PACKAGE_DIR/
cp tailwind.config.ts $PACKAGE_DIR/
cp postcss.config.js $PACKAGE_DIR/
cp components.json $PACKAGE_DIR/
cp drizzle.config.ts $PACKAGE_DIR/

# Копируем файлы развертывания
cp .env.production $PACKAGE_DIR/
cp ecosystem.config.js $PACKAGE_DIR/
cp beget-deploy.js $PACKAGE_DIR/

# Копируем документацию
cp BEGET-DEPLOYMENT.md $PACKAGE_DIR/
cp BEGET-QUICK-START.md $PACKAGE_DIR/
cp README-deployment.md $PACKAGE_DIR/
cp GOOGLE-TTS-SETUP.md $PACKAGE_DIR/

# Создаем README для развертывания
cat > $PACKAGE_DIR/README.md << 'EOF'
# Telegram бот Хабаровской филармонии

## Быстрое развертывание на Beget

### 1. Загрузка на сервер
```bash
# Распакуйте архив и загрузите на ваш Beget сервер
scp -r philharmonic-bot-beget/* username@your-server:/path/to/project/
```

### 2. Установка зависимостей
```bash
ssh username@your-server
cd /path/to/project
npm install
npm install -g pm2 tsx
```

### 3. Настройка
```bash
# Отредактируйте .env.production
nano .env.production
# Укажите ваш TELEGRAM_BOT_TOKEN
```

### 4. Сборка и запуск
```bash
npm run build
npm run pm2:start
```

### 5. Проверка
```bash
pm2 status
pm2 logs philharmonic-bot
```

## Функции бота
- 🎼 Поиск концертов по ключевым словам
- 🎯 Пушкинская карта события  
- 🌟 Детские программы
- 💬 Контактная информация
- 🏛️ Адрес и время работы
- 🎤 Распознавание голосовых сообщений
- 🔊 Голосовые ответы (TTS)

## Техподдержка
Подробные инструкции в файлах:
- BEGET-DEPLOYMENT.md - полное руководство
- BEGET-QUICK-START.md - быстрый старт
- GOOGLE-TTS-SETUP.md - настройка голосовых функций

Бот готов к работе 24/7 на Beget хостинге!
EOF

# Создаем logs директорию
mkdir -p $PACKAGE_DIR/logs

# Создаем .gitignore для развертывания
cat > $PACKAGE_DIR/.gitignore << 'EOF'
node_modules/
dist/
.env
logs/*.log
*.log
.DS_Store
EOF

echo "✅ Создание архива..."
tar -czf philharmonic-bot-beget.tar.gz $PACKAGE_DIR/

echo "🎉 Пакет готов!"
echo "📁 Файл: philharmonic-bot-beget.tar.gz"
echo "📂 Папка: $PACKAGE_DIR/"
echo ""
echo "Следующие шаги:"
echo "1. Скачайте архив philharmonic-bot-beget.tar.gz"
echo "2. Загрузите на ваш Beget сервер"
echo "3. Следуйте инструкциям в README.md"