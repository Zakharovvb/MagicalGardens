# Размещение Telegram бота на Beget.com

## Вариант 1: VPS/VDS (Рекомендуемый)

### Преимущества VPS на Beget:
- Полный контроль над сервером
- От 7 рублей в день для тестирования
- 1-16 CPU ядер, 1GB-480GB дискового пространства
- Возможность самостоятельного администрирования

### Пошаговая инструкция:

#### 1. Подключение к серверу
```bash
ssh username@your-server-ip
```

#### 2. Установка Node.js
```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка Node.js LTS
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs

# Проверка установки
node --version
npm --version
```

#### 3. Установка PM2 для управления процессами
```bash
sudo npm install -g pm2
```

#### 4. Загрузка проекта
```bash
# Клонирование из Git
git clone https://github.com/ваш-username/ваш-репозиторий.git
cd ваш-проект

# Или загрузка через SCP/FTP
```

#### 5. Настройка проекта
```bash
# Установка зависимостей
npm install

# Создание файла окружения
nano .env
```

Содержимое `.env`:
```
TELEGRAM_BOT_TOKEN=ваш_токен_бота
NODE_ENV=production
PORT=3000
```

#### 6. Запуск с PM2
```bash
# Запуск приложения
pm2 start server/index.ts --name "philharmonic-bot" --interpreter tsx

# Автозапуск при перезагрузке сервера
pm2 startup
pm2 save

# Проверка статуса
pm2 status
pm2 logs philharmonic-bot
```

#### 7. Настройка Nginx (опционально для веб-интерфейса)
```bash
sudo apt install nginx
sudo nano /etc/nginx/sites-available/philharmonic
```

Конфигурация Nginx:
```nginx
server {
    listen 80;
    server_name ваш-домен.ru;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/philharmonic /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## Вариант 2: Виртуальный хостинг

### Ограничения:
- Меньше контроля над окружением
- Возможные ограничения на долгоработающие процессы
- Стоимость: 320-890 рублей/месяц

### Инструкция:
1. Загрузите файлы проекта через файловый менеджер
2. Установите зависимости через SSH (если доступно)
3. Настройте cron-задачу для поддержания работы бота

## Мониторинг и обслуживание

### Полезные команды PM2:
```bash
# Просмотр логов
pm2 logs philharmonic-bot

# Перезапуск
pm2 restart philharmonic-bot

# Остановка
pm2 stop philharmonic-bot

# Удаление из PM2
pm2 delete philharmonic-bot

# Мониторинг в реальном времени
pm2 monit
```

### Автоматические обновления:
```bash
# Создание скрипта обновления
nano update-bot.sh
```

Содержимое скрипта:
```bash
#!/bin/bash
cd /путь/к/проекту
git pull origin main
npm install
pm2 restart philharmonic-bot
```

```bash
chmod +x update-bot.sh
```

## Стоимость размещения на Beget:

### VPS тарифы:
- **Тестирование**: 7 рублей/день
- **Базовый VPS**: от 300 рублей/месяц
- **Продвинутый**: от 1000 рублей/месяц

### Виртуальный хостинг:
- **При оплате на год**: 320-720 рублей/месяц
- **При помесячной оплате**: 390-890 рублей/месяц

## Преимущества размещения на Beget:

✅ Российский хостинг-провайдер  
✅ Техподдержка 24/7 на русском языке  
✅ 30 дней бесплатного тестирования  
✅ Поддержка различных способов оплаты  
✅ SSL-сертификаты Let's Encrypt  
✅ Backup и антивирус включены  

## Контакты поддержки Beget:
- Телефон, чат в панели управления
- VK, Telegram, email
- Круглосуточная техподдержка

Для получения наиболее актуальной информации по Node.js на Beget рекомендуется обратиться в их техподдержку.