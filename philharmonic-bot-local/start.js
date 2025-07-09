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
