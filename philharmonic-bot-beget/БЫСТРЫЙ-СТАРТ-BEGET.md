# 🚀 Быстрый запуск на Beget

## Что в этом пакете
Полный рабочий Telegram бот для Хабаровской филармонии с:
- Поиском концертов по Google Sheets
- Голосовым распознаванием и синтезом речи
- Контактной информацией и FAQ
- Админ-функциями для уведомлений

## Пошаговое развертывание

### 1️⃣ Подготовка сервера Beget
1. Заказать VPS на beget.com (от 300 руб/месяц)
2. Получить SSH доступ к серверу

### 2️⃣ Загрузка проекта
```bash
# Загрузить архив на сервер через FTP или SCP
scp philharmonic-bot-beget.tar.gz username@your-server:/home/username/

# Подключиться к серверу
ssh username@your-server

# Распаковать архив
tar -xzf philharmonic-bot-beget.tar.gz
cd philharmonic-bot-beget
```

### 3️⃣ Установка окружения
```bash
# Обновить систему
sudo apt update && sudo apt upgrade -y

# Установить Node.js LTS
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs

# Установить PM2 и tsx
sudo npm install -g pm2 tsx

# Установить зависимости проекта
npm install
```

### 4️⃣ Настройка бота
```bash
# Отредактировать файл конфигурации
nano .env.production
```

**Обязательно укажите:**
```env
TELEGRAM_BOT_TOKEN=ваш_токен_бота_от_BotFather
```

**Опционально (для дополнительных функций):**
```env
GOOGLE_SHEETS_ID=ваш_id_таблицы
OPENAI_API_KEY=ваш_ключ_openai
```

### 5️⃣ Запуск
```bash
# Собрать проект
npm run build

# Запустить с PM2
npm run pm2:start

# Настроить автозапуск
pm2 startup
pm2 save
```

### 6️⃣ Проверка работы
```bash
# Статус процессов
pm2 status

# Просмотр логов
pm2 logs philharmonic-bot

# Перезапуск при необходимости
pm2 restart philharmonic-bot
```

## ✅ Готово!
Ваш бот работает 24/7 на сервере Beget.

## 🛠 Управление

### Полезные команды PM2:
```bash
pm2 stop philharmonic-bot     # Остановить
pm2 restart philharmonic-bot  # Перезапустить
pm2 delete philharmonic-bot   # Удалить из PM2
pm2 monit                     # Мониторинг в реальном времени
```

### Обновление кода:
```bash
# После изменений в коде
npm run build
pm2 restart philharmonic-bot
```

## 📋 Что дальше?
- Протестировать бота в Telegram
- Настроить Google Sheets (инструкция в GOOGLE-TTS-SETUP.md)
- Добавить голосовые функции (опционально)

## 🆘 Поддержка
При проблемах см. подробные инструкции:
- `BEGET-DEPLOYMENT.md` - полное руководство
- `GOOGLE-TTS-SETUP.md` - настройка голосовых функций

Все готово для продуктивной работы! 🎉