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
