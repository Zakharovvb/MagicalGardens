#!/bin/bash

# ===========================================
# АВТОМАТИЧЕСКАЯ УСТАНОВКА БОТА ФИЛАРМОНИИ
# ===========================================

set -e  # Остановка при ошибке

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Функции для цветного вывода
print_success() { echo -e "${GREEN}✓ $1${NC}"; }
print_error() { echo -e "${RED}✗ $1${NC}"; }
print_warning() { echo -e "${YELLOW}⚠ $1${NC}"; }
print_info() { echo -e "${BLUE}ℹ $1${NC}"; }

print_info "=== УСТАНОВКА TELEGRAM БОТА ФИЛАРМОНИИ ==="

# Проверка операционной системы
OS="unknown"
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    if command -v apt >/dev/null 2>&1; then
        OS="debian"
    elif command -v yum >/dev/null 2>&1; then
        OS="rhel"
    fi
elif [[ "$OSTYPE" == "darwin"* ]]; then
    OS="macos"
fi

print_info "Обнаружена ОС: $OS"

# Функция установки Node.js
install_nodejs() {
    print_info "Установка Node.js..."
    
    case $OS in
        "debian")
            curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
            sudo apt-get install -y nodejs
            ;;
        "rhel")
            curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
            sudo yum install -y nodejs npm
            ;;
        "macos")
            if command -v brew >/dev/null 2>&1; then
                brew install node@20
            else
                print_error "Homebrew не найден. Установите Node.js вручную с nodejs.org"
                exit 1
            fi
            ;;
        *)
            print_error "Неподдерживаемая ОС. Установите Node.js 20.x вручную"
            exit 1
            ;;
    esac
    
    print_success "Node.js установлен"
}

# Проверка Node.js
check_nodejs() {
    if command -v node >/dev/null 2>&1; then
        NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$NODE_VERSION" -ge 18 ]; then
            print_success "Node.js $(node -v) найден"
            return 0
        else
            print_warning "Найдена старая версия Node.js $(node -v)"
            return 1
        fi
    else
        print_warning "Node.js не найден"
        return 1
    fi
}

# Установка зависимостей
install_dependencies() {
    print_info "Установка зависимостей проекта..."
    
    if [ -f "package.json" ]; then
        npm install
        print_success "Зависимости установлены"
    else
        print_error "package.json не найден"
        exit 1
    fi
}

# Настройка переменных окружения
setup_environment() {
    print_info "Настройка переменных окружения..."
    
    if [ ! -f ".env" ]; then
        cp .env.example .env
        print_success "Создан файл .env из шаблона"
        print_warning "ВНИМАНИЕ: Необходимо заполнить переменные в файле .env"
        print_warning "Как минимум нужно указать TELEGRAM_BOT_TOKEN"
    else
        print_info "Файл .env уже существует"
    fi
}

# Создание директорий
create_directories() {
    print_info "Создание необходимых директорий..."
    
    mkdir -p logs
    mkdir -p tmp
    mkdir -p backups
    
    print_success "Директории созданы"
}

# Установка как системный сервис
install_service() {
    if [ "$OS" == "debian" ] || [ "$OS" == "rhel" ]; then
        read -p "Установить как системный сервис? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            setup_systemd_service
        fi
    fi
}

setup_systemd_service() {
    print_info "Настройка системного сервиса..."
    
    PROJECT_DIR=$(pwd)
    SERVICE_FILE="/etc/systemd/system/philharmonic-bot.service"
    
    sudo tee $SERVICE_FILE > /dev/null <<EOF
[Unit]
Description=Philharmonic Telegram Bot
After=network.target

[Service]
Type=simple
User=\$(whoami)
WorkingDirectory=$PROJECT_DIR
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

    sudo systemctl daemon-reload
    sudo systemctl enable philharmonic-bot
    
    print_success "Системный сервис настроен"
    print_info "Для запуска: sudo systemctl start philharmonic-bot"
    print_info "Для просмотра логов: sudo journalctl -u philharmonic-bot -f"
}

# Проверка конфигурации
check_configuration() {
    print_info "Проверка конфигурации..."
    
    if [ -f ".env" ]; then
        if grep -q "ВАШ_ТОКЕН_БОТА_ЗДЕСЬ" .env; then
            print_error "Необходимо указать токен бота в файле .env"
            print_info "Получите токен у @BotFather в Telegram"
            return 1
        fi
        
        if grep -q "TELEGRAM_BOT_TOKEN=" .env; then
            print_success "Токен бота настроен"
        fi
    fi
    
    return 0
}

# Тестовый запуск
test_run() {
    read -p "Запустить тестовый запуск? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_info "Запуск в тестовом режиме..."
        print_info "Нажмите Ctrl+C для остановки"
        npm run dev
    fi
}

# Основная функция установки
main() {
    print_info "Начало установки..."
    
    # Проверка прав
    if [ "$EUID" -eq 0 ]; then
        print_warning "Не рекомендуется запускать от root"
    fi
    
    # Проверка и установка Node.js
    if ! check_nodejs; then
        read -p "Установить Node.js? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            install_nodejs
        else
            print_error "Node.js необходим для работы"
            exit 1
        fi
    fi
    
    # Установка зависимостей
    install_dependencies
    
    # Настройка окружения
    setup_environment
    create_directories
    
    # Проверка конфигурации
    if check_configuration; then
        print_success "Конфигурация в порядке"
    else
        print_warning "Требуется дополнительная настройка"
    fi
    
    # Установка сервиса
    install_service
    
    print_success "=== УСТАНОВКА ЗАВЕРШЕНА ==="
    print_info ""
    print_info "Следующие шаги:"
    print_info "1. Отредактируйте файл .env и укажите токен бота"
    print_info "2. Настройте Google Sheets API (если нужно)"
    print_info "3. Запустите бота: npm start"
    print_info ""
    print_info "Полная документация: LOCAL-DEPLOYMENT.md"
    
    # Предложить тестовый запуск
    test_run
}

# Обработка сигналов
trap 'print_error "Установка прервана"; exit 1' INT TERM

# Запуск
main "$@"