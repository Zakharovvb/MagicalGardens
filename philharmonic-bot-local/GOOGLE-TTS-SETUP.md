# Google Text-to-Speech Setup Guide

## Преимущества Google TTS

Google Cloud Text-to-Speech предоставляет:
- **Бесплатный лимит**: 1 миллион символов в месяц
- **Высокое качество**: Wavenet голоса для русского языка  
- **Простая интеграция**: Работает через переменные окружения
- **Низкая стоимость**: $4 за миллион символов после бесплатного лимита

## Быстрая настройка

### 1. Создание Google Cloud проекта

1. Перейдите на [Google Cloud Console](https://console.cloud.google.com/)
2. Создайте новый проект или выберите существующий
3. Включите Text-to-Speech API

### 2. Аутентификация

**Вариант A: Service Account Key (рекомендуется)**

1. Создайте Service Account в Google Cloud Console
2. Скачайте JSON ключ
3. Установите переменную окружения:
   ```bash
   export GOOGLE_APPLICATION_CREDENTIALS="/path/to/your/service-account-key.json"
   ```

**Вариант B: Application Default Credentials**

1. Установите Google Cloud SDK
2. Выполните команду:
   ```bash
   gcloud auth application-default login
   ```

### 3. Использование в боте

Система автоматически использует Google TTS если доступен, иначе переключается на OpenAI.

## Настройка голоса

В коде используется:
- **Язык**: `ru-RU` (русский)
- **Голос**: `ru-RU-Wavenet-A` (женский, высокое качество)
- **Формат**: `OGG_OPUS` (оптимальный для Telegram)

## Тестирование

Система логирует использование TTS:
- `Google TTS client initialized successfully` - успешная инициализация
- `Google TTS speech generated successfully` - успешная генерация голоса
- `Google TTS generation failed` - ошибка генерации

## Стоимость

- **0-1M символов/месяц**: Бесплатно
- **1M+ символов**: $4.00 за миллион символов
- **Wavenet голоса**: +$16.00 за миллион символов

Для справки: средний ответ бота содержит ~100-200 символов.