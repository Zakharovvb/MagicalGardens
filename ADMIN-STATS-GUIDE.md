# Руководство по просмотру статистики для администратора

## Доступ к статистике

### 1. API Endpoints для статистики

**Общая статистика:**
```
GET http://localhost:5000/api/stats
```

**Расширенная статистика для администратора:**
```
GET http://localhost:5000/api/stats/admin
```

### 2. Прямой доступ к базе данных

**Просмотр всех записей:**
```sql
SELECT * FROM bot_stats ORDER BY timestamp DESC LIMIT 20;
```

**Статистика по типам сообщений:**
```sql
SELECT 
  message_type,
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM bot_stats), 2) as percentage
FROM bot_stats 
GROUP BY message_type 
ORDER BY count DESC;
```

**Активность пользователей:**
```sql
SELECT 
  user_id,
  username,
  first_name,
  COUNT(*) as total_interactions,
  COUNT(DISTINCT DATE(timestamp)) as active_days
FROM bot_stats 
GROUP BY user_id, username, first_name 
ORDER BY total_interactions DESC;
```

**Популярные поисковые запросы:**
```sql
SELECT 
  message_content,
  COUNT(*) as frequency
FROM bot_stats 
WHERE query_type = 'general' 
  AND message_type = 'text'
GROUP BY message_content 
ORDER BY frequency DESC 
LIMIT 10;
```

**Статистика по найденным событиям:**
```sql
SELECT 
  query_type,
  action_type,
  AVG(events_found) as avg_events_found,
  COUNT(*) as total_queries
FROM bot_stats 
WHERE events_found > 0 
GROUP BY query_type, action_type;
```

### 3. Команды администратора в Telegram

**Общая статистика:**
```
/admin_stats
```

**Массовая рассылка:**
```
/admin_broadcast Текст сообщения для всех пользователей
```

**Режим обслуживания:**
```
/admin_maintenance_on
/admin_maintenance_off
```

## Структура данных в bot_stats

| Поле | Описание |
|------|----------|
| id | Уникальный идентификатор записи |
| user_id | ID пользователя Telegram |
| chat_id | ID чата |
| username | Имя пользователя (@username) |
| first_name | Имя пользователя |
| last_name | Фамилия пользователя |
| message_type | Тип сообщения (text, voice, video_note, button) |
| message_content | Содержание сообщения |
| query_type | Тип запроса (general, pushkin, children, music) |
| action_type | Тип действия (search, contact, menu, restart) |
| events_found | Количество найденных событий |
| timestamp | Время взаимодействия |

## Примеры использования

### Проверка работоспособности API
```bash
curl -s http://localhost:5000/api/stats/admin
```

### Анализ активности за последний час
```sql
SELECT 
  message_type,
  COUNT(*) as count
FROM bot_stats 
WHERE timestamp > NOW() - INTERVAL '1 hour'
GROUP BY message_type;
```

### Топ пользователей по активности
```sql
SELECT 
  COALESCE(username, first_name, 'Пользователь ' || user_id) as user_name,
  COUNT(*) as interactions,
  MAX(timestamp) as last_activity
FROM bot_stats 
GROUP BY user_id, username, first_name 
ORDER BY interactions DESC 
LIMIT 10;
```

### Эффективность поиска
```sql
SELECT 
  CASE 
    WHEN events_found = 0 THEN 'Не найдено'
    WHEN events_found BETWEEN 1 AND 3 THEN '1-3 события'
    WHEN events_found BETWEEN 4 AND 10 THEN '4-10 событий'
    ELSE 'Больше 10'
  END as result_range,
  COUNT(*) as query_count
FROM bot_stats 
WHERE query_type = 'general' 
  AND action_type = 'search'
GROUP BY result_range;
```

## Мониторинг производительности

### Ежедневные отчеты
```sql
SELECT 
  DATE(timestamp) as date,
  COUNT(*) as total_interactions,
  COUNT(DISTINCT user_id) as unique_users,
  COUNT(CASE WHEN message_type = 'voice' THEN 1 END) as voice_messages,
  COUNT(CASE WHEN message_type = 'video_note' THEN 1 END) as video_messages
FROM bot_stats 
GROUP BY DATE(timestamp) 
ORDER BY date DESC 
LIMIT 7;
```

### Часы пиковой активности
```sql
SELECT 
  EXTRACT(HOUR FROM timestamp) as hour,
  COUNT(*) as interactions
FROM bot_stats 
GROUP BY EXTRACT(HOUR FROM timestamp) 
ORDER BY interactions DESC;
```

## Автоматизация отчетов

Для автоматической генерации отчетов можно использовать cron задачи или создать скрипт, который будет отправлять статистику администратору через Telegram.

## Безопасность

- Доступ к API статистики не защищен аутентификацией
- Рекомендуется добавить авторизацию для production использования
- Статистика содержит персональные данные пользователей