#!/bin/bash

# Скрипт настройки российских SIP-провайдеров
# Автоматическая настройка транков для основных операторов РФ

echo "=========================================="
echo "Настройка российских SIP-провайдеров"
echo "=========================================="

ASTERISK_CONF_DIR="/etc/asterisk"
BACKUP_DIR="/etc/asterisk/backup-$(date +%Y%m%d-%H%M%S)"

# Создание резервной копии
echo "Создание резервной копии конфигурации..."
mkdir -p $BACKUP_DIR
cp -r $ASTERISK_CONF_DIR/* $BACKUP_DIR/

# Функция для настройки МТС
setup_mts() {
    echo "Настройка транка МТС..."
    read -p "Введите ваш логин МТС: " mts_login
    read -s -p "Введите ваш пароль МТС: " mts_password
    echo
    read -p "Введите ваш номер МТС (в формате +7XXXXXXXXXX): " mts_number
    
    cat >> $ASTERISK_CONF_DIR/sip.conf << EOF

; === Транк МТС ===
[mts-trunk]
type=friend
context=incoming
host=sip.mts.ru
port=5060
username=$mts_login
secret=$mts_password
fromuser=$mts_login
fromdomain=sip.mts.ru
insecure=port,invite
canreinvite=no
nat=force_rport,comedia
qualify=yes
disallow=all
allow=ulaw
allow=alaw
allow=gsm
defaultip=sip.mts.ru
dtmfmode=rfc2833
callerid="MTS Trunk" <$mts_number>
EOF

    echo "Транк МТС настроен."
}

# Функция для настройки Билайн
setup_beeline() {
    echo "Настройка транка Билайн..."
    read -p "Введите ваш логин Билайн: " beeline_login
    read -s -p "Введите ваш пароль Билайн: " beeline_password
    echo
    read -p "Введите ваш номер Билайн (в формате +7XXXXXXXXXX): " beeline_number
    
    cat >> $ASTERISK_CONF_DIR/sip.conf << EOF

; === Транк Билайн ===
[beeline-trunk]
type=friend
context=incoming
host=sip.beeline.ru
port=5060
username=$beeline_login
secret=$beeline_password
fromuser=$beeline_login
fromdomain=sip.beeline.ru
insecure=port,invite
canreinvite=no
nat=force_rport,comedia
qualify=yes
disallow=all
allow=ulaw
allow=alaw
allow=gsm
defaultip=sip.beeline.ru
dtmfmode=rfc2833
callerid="Beeline Trunk" <$beeline_number>
EOF

    echo "Транк Билайн настроен."
}

# Функция для настройки VoxLink
setup_voxlink() {
    echo "Настройка транка VoxLink..."
    read -p "Введите ваш логин VoxLink: " voxlink_login
    read -s -p "Введите ваш пароль VoxLink: " voxlink_password
    echo
    read -p "Введите ваш номер VoxLink (в формате +7XXXXXXXXXX): " voxlink_number
    
    cat >> $ASTERISK_CONF_DIR/sip.conf << EOF

; === Транк VoxLink ===
[voxlink-trunk]
type=friend
context=incoming
host=sip.voxlink.ru
port=5060
username=$voxlink_login
secret=$voxlink_password
fromuser=$voxlink_login
fromdomain=sip.voxlink.ru
insecure=port,invite
canreinvite=no
nat=force_rport,comedia
qualify=yes
disallow=all
allow=ulaw
allow=alaw
allow=gsm
defaultip=sip.voxlink.ru
dtmfmode=rfc2833
callerid="VoxLink Trunk" <$voxlink_number>
EOF

    echo "Транк VoxLink настроен."
}

# Функция для настройки Zadarma
setup_zadarma() {
    echo "Настройка транка Zadarma..."
    read -p "Введите ваш логин Zadarma: " zadarma_login
    read -s -p "Введите ваш пароль Zadarma: " zadarma_password
    echo
    read -p "Введите ваш номер Zadarma (в формате +7XXXXXXXXXX): " zadarma_number
    
    cat >> $ASTERISK_CONF_DIR/sip.conf << EOF

; === Транк Zadarma ===
[zadarma-trunk]
type=friend
context=incoming
host=sip.zadarma.com
port=5060
username=$zadarma_login
secret=$zadarma_password
fromuser=$zadarma_login
fromdomain=sip.zadarma.com
insecure=port,invite
canreinvite=no
nat=force_rport,comedia
qualify=yes
disallow=all
allow=ulaw
allow=alaw
allow=gsm
defaultip=sip.zadarma.com
dtmfmode=rfc2833
callerid="Zadarma Trunk" <$zadarma_number>
EOF

    echo "Транк Zadarma настроен."
}

# Настройка маршрутизации
setup_routing() {
    echo "Настройка маршрутизации исходящих звонков..."
    
    read -p "Какой транк использовать по умолчанию? (mts/beeline/voxlink/zadarma): " default_trunk
    
    cat > $ASTERISK_CONF_DIR/extensions_russian.conf << EOF
; Маршрутизация для российских номеров

[outbound-routing]
; Звонки на российские мобильные номера
exten => _+7XXXXXXXXX,1,NoOp(Исходящий звонок на \${EXTEN})
exten => _+7XXXXXXXXX,n,Set(CALLERID(num)=\${CALLERID(num)})
exten => _+7XXXXXXXXX,n,Dial(SIP/${default_trunk}-trunk/\${EXTEN},60)
exten => _+7XXXXXXXXX,n,Hangup()

; Звонки на номера без +7 (начинающиеся с 8)
exten => _8XXXXXXXXX,1,NoOp(Исходящий звонок на \${EXTEN})
exten => _8XXXXXXXXX,n,Set(REFORMATTED=+7\${EXTEN:1})
exten => _8XXXXXXXXX,n,Dial(SIP/${default_trunk}-trunk/\${REFORMATTED},60)
exten => _8XXXXXXXXX,n,Hangup()

; Звонки на номера начинающиеся с 7
exten => _7XXXXXXXXX,1,NoOp(Исходящий звонок на \${EXTEN})
exten => _7XXXXXXXXX,n,Set(REFORMATTED=+\${EXTEN})
exten => _7XXXXXXXXX,n,Dial(SIP/${default_trunk}-trunk/\${REFORMATTED},60)
exten => _7XXXXXXXXX,n,Hangup()

; Экстренные службы
exten => 112,1,Dial(SIP/${default_trunk}-trunk/112,30)
exten => 101,1,Dial(SIP/${default_trunk}-trunk/101,30)
exten => 102,1,Dial(SIP/${default_trunk}-trunk/102,30)
exten => 103,1,Dial(SIP/${default_trunk}-trunk/103,30)

; Короткие номера (справочные службы)
exten => _XXX,1,Dial(SIP/${default_trunk}-trunk/\${EXTEN},30)
EOF

    # Добавляем include в основной файл extensions.conf
    if ! grep -q "include => outbound-routing" $ASTERISK_CONF_DIR/extensions.conf; then
        echo "" >> $ASTERISK_CONF_DIR/extensions.conf
        echo "; Включение российской маршрутизации" >> $ASTERISK_CONF_DIR/extensions.conf
        echo "include => outbound-routing" >> $ASTERISK_CONF_DIR/extensions.conf
    fi
}

# Тестирование соединения
test_trunk() {
    local trunk_name=$1
    echo "Тестирование транка $trunk_name..."
    
    asterisk -rx "sip show peer $trunk_name-trunk" | grep -q "OK" && {
        echo "✓ Транк $trunk_name подключен успешно"
    } || {
        echo "✗ Транк $trunk_name не подключен"
    }
}

# Основное меню
while true; do
    echo ""
    echo "Выберите действие:"
    echo "1) Настроить транк МТС"
    echo "2) Настроить транк Билайн"
    echo "3) Настроить транк VoxLink"
    echo "4) Настроить транк Zadarma"
    echo "5) Настроить маршрутизацию"
    echo "6) Тестировать транки"
    echo "7) Перезапустить Asterisk"
    echo "8) Выход"
    echo ""
    read -p "Ваш выбор (1-8): " choice
    
    case $choice in
        1) setup_mts ;;
        2) setup_beeline ;;
        3) setup_voxlink ;;
        4) setup_zadarma ;;
        5) setup_routing ;;
        6) 
            echo "Тестирование транков..."
            test_trunk "mts"
            test_trunk "beeline"
            test_trunk "voxlink"
            test_trunk "zadarma"
            ;;
        7) 
            echo "Перезапуск Asterisk..."
            systemctl restart asterisk
            sleep 5
            systemctl status asterisk
            ;;
        8) 
            echo "Настройка завершена."
            exit 0
            ;;
        *) 
            echo "Неверный выбор. Попробуйте снова."
            ;;
    esac
done