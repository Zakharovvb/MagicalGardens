# Локальное развертывание бота

## Требования
- Node.js 18+ 
- npm или yarn

## Установка
```bash
npm install
```

## Настройка переменных окружения
Создайте файл `.env` в корне проекта:
```
TELEGRAM_BOT_TOKEN=ваш_токен_бота
GOOGLE_SHEETS_CREDENTIALS=ваши_креды_гугл_шитс
```

## Запуск
```bash
npm run dev
```

## Для VPS развертывания
1. Установите PM2: `npm install -g pm2`
2. Запустите: `pm2 start npm --name "philharmonic-bot" -- run dev`
3. Настройте автозапуск: `pm2 startup`

## Структура проекта
- `server/` - серверная часть с Telegram ботом
- `client/` - веб-интерфейс (опционально)
- `shared/` - общие типы и схемы