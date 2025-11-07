#!/bin/bash
# Быстрая установка IP-телефонии для российских номеров

set -e

echo "=============================================="
echo "Быстрая установка IP-телефонии"
echo "=============================================="

# Проверка прав root
if [ "$EUID" -ne 0 ]; then
    echo "Этот скрипт должен запускаться от имени root"
    echo "Используйте: sudo $0"
    exit 1
fi

# Определение операционной системы
if [ -f /etc/debian_version ]; then
    OS="debian"
    echo "Обнаружена система на базе Debian/Ubuntu"
elif [ -f /etc/redhat-release ]; then
    OS="redhat"
    echo "Обнаружена система на базе RedHat/CentOS"
else
    echo "Неподдерживаемая операционная система"
    exit 1
fi

# Функция логирования
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1"
}

# Функция проверки команды
check_command() {
    if command -v $1 >/dev/null 2>&1; then
        log "✓ $1 найден"
        return 0
    else
        log "✗ $1 не найден"
        return 1
    fi
}

# Обновление системы
log "Обновление системы..."
if [ "$OS" = "debian" ]; then
    apt update && apt upgrade -y
    apt install -y curl wget git unzip
elif [ "$OS" = "redhat" ]; then
    dnf update -y
    dnf install -y curl wget git unzip epel-release
fi

# Проверка доступности интернета
log "Проверка подключения к интернету..."
if ping -c 1 google.com >/dev/null 2>&1; then
    log "✓ Интернет подключен"
else
    log "✗ Нет подключения к интернету"
    exit 1
fi

# Создание рабочей директории
WORK_DIR="/opt/ip-telephony"
log "Создание рабочей директории: $WORK_DIR"
mkdir -p $WORK_DIR
cd $WORK_DIR

# Загрузка проекта
log "Загрузка проекта IP-телефонии..."
if [ ! -d ".git" ]; then
    git clone https://github.com/your-repo/ip-telephony.git .
else
    git pull origin main
fi

# Проверка наличия скриптов
if [ ! -f "scripts/install.sh" ]; then
    log "✗ Скрипт установки не найден"
    exit 1
fi

# Запуск основного скрипта установки
log "Запуск основного скрипта установки..."
chmod +x scripts/install.sh
./scripts/install.sh

# Проверка установки
log "Проверка установки..."
sleep 5

# Проверка Asterisk
if systemctl is-active --quiet asterisk; then
    log "✓ Asterisk запущен"
else
    log "✗ Asterisk не запущен"
    systemctl status asterisk
fi

# Проверка веб-интерфейса
if systemctl is-active --quiet asterisk-web; then
    log "✓ Веб-интерфейс запущен"
else
    log "✗ Веб-интерфейс не запущен"
    systemctl status asterisk-web
fi

# Получение IP адреса
SERVER_IP=$(hostname -I | awk '{print $1}')

echo ""
echo "=============================================="
echo "Установка завершена успешно!"
echo "=============================================="
echo ""
echo "🌐 Веб-интерфейс: http://$SERVER_IP:3000"
echo "👤 Логин: admin"
echo "🔑 Пароль: admin123"
echo ""
echo "📚 Документация:"
echo "   - Настройка провайдеров: docs/sip-providers.md"
echo "   - Управление пользователями: docs/users-setup.md"
echo "   - Веб-интерфейс: docs/web-interface.md"
echo ""
echo "🔧 Полезные команды:"
echo "   - Консоль Asterisk: asterisk -r"
echo "   - Статус служб: systemctl status asterisk asterisk-web"
echo "   - Логи: tail -f /var/log/asterisk/messages"
echo ""
echo "⚠️  ВАЖНО: Смените пароль по умолчанию!"
echo ""
echo "=============================================="