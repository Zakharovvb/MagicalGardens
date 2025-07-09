# Быстрая справка для администратора

## Команды в Telegram

### Статистика
```
/admin_stats
```
Показывает детальную статистику бота включая:
- Количество пользователей и диалогов
- Статистику взаимодействий из базы данных
- Разбивку по типам сообщений
- Активных пользователей за 24 часа

### Рассылка
```
/admin_broadcast Текст сообщения
```
Отправляет сообщение всем пользователям бота

### Режим обслуживания
```
/admin_maintenance_on
/admin_maintenance_off
```
Включает/выключает режим технического обслуживания

## HTTP API для статистики

### Общая статистика
```
GET http://localhost:5000/api/stats
```

### Расширенная статистика
```
GET http://localhost:5000/api/stats/admin
```

## Прямой доступ к базе данных

### Быстрые запросы
```sql
-- Количество записей
SELECT COUNT(*) FROM bot_stats;

-- Последние 10 взаимодействий
SELECT * FROM bot_stats ORDER BY timestamp DESC LIMIT 10;

-- Статистика по типам сообщений
SELECT message_type, COUNT(*) as count FROM bot_stats GROUP BY message_type;

-- Активные пользователи
SELECT user_id, COUNT(*) as interactions FROM bot_stats GROUP BY user_id ORDER BY interactions DESC;
```

## Структура bot_stats

- **user_id** - ID пользователя Telegram
- **message_type** - text, voice, video_note, button
- **message_content** - Содержание сообщения
- **query_type** - general, pushkin, children, music
- **action_type** - search, contact, menu, restart
- **events_found** - Количество найденных событий
- **timestamp** - Время взаимодействия