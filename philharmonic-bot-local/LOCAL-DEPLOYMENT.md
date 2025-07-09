# Локальное развертывание Telegram-бота Филармонии

## Требования к системе

### Операционная система
- Ubuntu 20.04+ / Debian 11+
- CentOS 8+ / RHEL 8+
- Windows 10+ (с WSL2)
- macOS 10.15+

### Программное обеспечение
- Node.js 20.x или выше
- npm 8.x или выше
- Git (для первоначального клонирования)

## Быстрый старт с флешки

### 1. Подготовка флешки
```bash
# Создайте папку на флешке
mkdir /media/usb/philharmonic-bot
cd /media/usb/philharmonic-bot

# Скопируйте все файлы проекта на флешку
```

### 2. Установка на новой системе
```bash
# Перейдите в папку проекта на флешке
cd /path/to/usb/philharmonic-bot

# Установите Node.js (если не установлен)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Установите зависимости
npm install

# Создайте файл окружения
cp .env.example .env
```

### 3. Настройка переменных окружения
Отредактируйте файл `.env`:
```bash
# Telegram Bot API
TELEGRAM_BOT_TOKEN=ваш_токен_бота

# Google Sheets API (опционально)
GOOGLE_SHEETS_ID=id_таблицы
GOOGLE_SERVICE_ACCOUNT_EMAIL=email_сервисного_аккаунта
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nваш_приватный_ключ\n-----END PRIVATE KEY-----\n"

# Настройки сервера
PORT=5000
NODE_ENV=production
```

### 4. Запуск
```bash
# Разработка (с горячей перезагрузкой)
npm run dev

# Продакшн
npm start

# В фоновом режиме (Linux/macOS)
nohup npm start &

# Как системный сервис (рекомендуется)
sudo npm run install-service
sudo systemctl start philharmonic-bot
```

## Файлы для копирования

### Основные файлы проекта
```
project/
├── server/                 # Серверная часть
├── client/                 # Веб-интерфейс
├── shared/                 # Общие схемы
├── package.json           # Зависимости
├── package-lock.json      # Точные версии
├── tsconfig.json          # TypeScript конфигурация
├── vite.config.ts         # Vite настройки
├── tailwind.config.ts     # Tailwind CSS
├── .env.example           # Пример переменных
└── LOCAL-DEPLOYMENT.md    # Эта инструкция
```

### Дополнительные файлы
```
├── drizzle.config.ts      # Настройки БД (если используется)
├── postcss.config.js      # PostCSS
├── components.json        # UI компоненты
└── README.md             # Основная документация
```

## Настройка Google Sheets API

### 1. Создание сервисного аккаунта
1. Зайдите в [Google Cloud Console](https://console.cloud.google.com/)
2. Создайте новый проект или выберите существующий
3. Включите Google Sheets API
4. Создайте сервисный аккаунт
5. Сгенерируйте JSON-ключ
6. Скопируйте email и приватный ключ в `.env`

### 2. Настройка доступа к таблице
1. Откройте Google Sheets таблицу
2. Поделитесь с email сервисного аккаунта (доступ на чтение)
3. Скопируйте ID таблицы из URL в `.env`

## Настройка Telegram бота

### 1. Создание бота
1. Напишите @BotFather в Telegram
2. Используйте команду `/newbot`
3. Следуйте инструкциям
4. Сохраните токен в `.env`

### 2. Настройки бота
```bash
# Установите команды бота
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setMyCommands" \
-H "Content-Type: application/json" \
-d '{
  "commands": [
    {"command": "start", "description": "Начать работу с ботом"},
    {"command": "help", "description": "Показать справку"},
    {"command": "events", "description": "Показать все события"}
  ]
}'
```

## Системный сервис (Linux)

### 1. Создание сервиса
Создайте файл `/etc/systemd/system/philharmonic-bot.service`:
```ini
[Unit]
Description=Philharmonic Telegram Bot
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/your/project
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

### 2. Запуск сервиса
```bash
sudo systemctl daemon-reload
sudo systemctl enable philharmonic-bot
sudo systemctl start philharmonic-bot
sudo systemctl status philharmonic-bot
```

## Мониторинг и логи

### Просмотр логов
```bash
# Системный сервис
sudo journalctl -u philharmonic-bot -f

# PM2 (альтернативный менеджер процессов)
npm install -g pm2
pm2 start npm --name "philharmonic-bot" -- start
pm2 logs philharmonic-bot
pm2 monit
```

### Мониторинг ресурсов
```bash
# Использование памяти и CPU
top -p $(pgrep -f "philharmonic-bot")

# Сетевые подключения
netstat -tulpn | grep :5000
```

## Обновление

### 1. Обновление кода
```bash
cd /path/to/project
git pull origin main
npm install
npm run build
sudo systemctl restart philharmonic-bot
```

### 2. Резервное копирование
```bash
# Создание бэкапа
tar -czf backup-$(date +%Y%m%d).tar.gz \
  --exclude=node_modules \
  --exclude=dist \
  .

# Восстановление
tar -xzf backup-20250703.tar.gz
npm install
```

## Безопасность

### 1. Настройка файрвола
```bash
# Ubuntu/Debian
sudo ufw allow 5000/tcp
sudo ufw enable

# CentOS/RHEL
sudo firewall-cmd --permanent --add-port=5000/tcp
sudo firewall-cmd --reload
```

### 2. SSL/TLS (опционально)
```bash
# Установка Nginx как reverse proxy
sudo apt install nginx

# Конфигурация в /etc/nginx/sites-available/philharmonic
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## Устранение неполадок

### Частые проблемы
1. **Бот не отвечает**: Проверьте токен в `.env`
2. **Ошибка Google Sheets**: Проверьте права доступа
3. **Порт занят**: Измените PORT в `.env`
4. **Нет данных**: Проверьте подключение к интернету

### Проверка статуса
```bash
# Проверка процесса
ps aux | grep node

# Проверка порта
lsof -i :5000

# Проверка логов
tail -f /var/log/syslog | grep philharmonic
```

## Поддержка

- Документация проекта: `README.md`
- Техническая архитектура: `replit.md`
- GitHub Issues: (если используется репозиторий)