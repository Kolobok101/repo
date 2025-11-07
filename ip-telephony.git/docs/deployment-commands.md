# Команды для развертывания IP-телефонии

## Быстрое развертывание (одной командой)

### Автоматическая установка
```bash
# Загрузка и запуск автоматической установки
curl -sSL https://raw.githubusercontent.com/your-repo/ip-telephony/main/scripts/quick-install.sh | bash
```

## Пошаговое развертывание

### 1. Подготовка системы

#### Ubuntu/Debian:
```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка основных зависимостей
sudo apt install -y wget curl git unzip build-essential

# Установка зависимостей для Asterisk
sudo apt install -y libssl-dev libncurses5-dev libnewt-dev libxml2-dev \
    linux-headers-$(uname -r) libsqlite3-dev uuid-dev libjansson-dev \
    libxslt1-dev

# Установка веб-зависимостей
sudo apt install -y nodejs npm mysql-server apache2 php php-mysql \
    php-mbstring php-xml libapache2-mod-php

# Установка дополнительных инструментов
sudo apt install -y fail2ban ufw htop nano vim
```

#### CentOS/RHEL 8/9:
```bash
# Обновление системы
sudo dnf update -y

# Установка EPEL репозитория
sudo dnf install -y epel-release

# Установка инструментов разработки
sudo dnf groupinstall -y "Development Tools"

# Установка зависимостей для Asterisk
sudo dnf install -y openssl-devel ncurses-devel newt-devel libxml2-devel \
    kernel-devel sqlite-devel libuuid-devel jansson-devel libxslt-devel

# Установка веб-зависимостей
sudo dnf install -y nodejs npm mariadb-server httpd php php-mysqlnd \
    php-mbstring php-xml

# Установка дополнительных инструментов
sudo dnf install -y fail2ban firewalld htop nano vim
```

### 2. Создание пользователя для Asterisk
```bash
# Создание пользователя asterisk
sudo useradd -r -d /var/lib/asterisk -s /bin/bash asterisk

# Создание необходимых директорий
sudo mkdir -p /etc/asterisk /var/lib/asterisk /var/log/asterisk \
    /var/spool/asterisk /usr/lib/asterisk

# Установка прав доступа
sudo chown -R asterisk:asterisk /var/lib/asterisk /var/log/asterisk \
    /var/spool/asterisk
```

### 3. Загрузка и установка Asterisk

```bash
# Переход в директорию исходного кода
cd /usr/src

# Загрузка Asterisk 20 LTS
sudo wget http://downloads.asterisk.org/pub/telephony/asterisk/asterisk-20-current.tar.gz

# Распаковка
sudo tar -xzf asterisk-20-current.tar.gz
cd asterisk-20.*/

# Установка дополнительных зависимостей
sudo contrib/scripts/install_prereq install

# Настройка сборки
sudo ./configure --with-jansson-bundled

# Создание конфигурации сборки
sudo make menuselect.makeopts

# Автоматическое включение русских звуков и необходимых модулей
sudo menuselect/menuselect \
    --enable app_macro \
    --enable chan_sip \
    --enable res_musiconhold \
    --enable CORE-SOUNDS-RU-ULAW \
    --enable CORE-SOUNDS-RU-ALAW \
    --enable CORE-SOUNDS-RU-GSM \
    --enable EXTRA-SOUNDS-RU-ULAW \
    --enable EXTRA-SOUNDS-RU-ALAW \
    --enable EXTRA-SOUNDS-RU-GSM \
    menuselect.makeopts

# Компиляция (займет 15-30 минут в зависимости от производительности)
sudo make -j$(nproc)

# Установка
sudo make install

# Установка примеров конфигурации
sudo make samples

# Установка systemd скриптов
sudo make config

# Установка logrotate
sudo make install-logrotate
```

### 4. Установка российских звуковых файлов
```bash
# Загрузка российских звуков
cd /usr/src
sudo wget http://downloads.asterisk.org/pub/telephony/sounds/asterisk-core-sounds-ru-ulaw-current.tar.gz
sudo wget http://downloads.asterisk.org/pub/telephony/sounds/asterisk-extra-sounds-ru-ulaw-current.tar.gz

# Установка звуков
cd /var/lib/asterisk/sounds
sudo tar -xzf /usr/src/asterisk-core-sounds-ru-ulaw-current.tar.gz
sudo tar -xzf /usr/src/asterisk-extra-sounds-ru-ulaw-current.tar.gz

# Установка прав доступа
sudo chown -R asterisk:asterisk /var/lib/asterisk/sounds
```

### 5. Конфигурация Asterisk для российских провайдеров

```bash
# Создание резервной копии стандартной конфигурации
sudo mkdir -p /etc/asterisk/backup-original
sudo cp -r /etc/asterisk/* /etc/asterisk/backup-original/

# Загрузка конфигурационных файлов проекта
cd /opt
sudo git clone https://github.com/your-repo/ip-telephony.git
cd ip-telephony

# Копирование конфигурации Asterisk
sudo cp asterisk/* /etc/asterisk/

# Установка прав доступа
sudo chown -R asterisk:asterisk /etc/asterisk
```

### 6. Настройка Manager Interface
```bash
# Создание конфигурации Manager Interface
sudo tee /etc/asterisk/manager.conf > /dev/null << 'EOF'
[general]
enabled = yes
port = 5038
bindaddr = 127.0.0.1

[admin]
secret = admin123
permit = 127.0.0.1/255.255.255.0
read = all
write = all
EOF

sudo chown asterisk:asterisk /etc/asterisk/manager.conf
```

### 7. Создание systemd сервиса для Asterisk
```bash
sudo tee /etc/systemd/system/asterisk.service > /dev/null << 'EOF'
[Unit]
Description=Asterisk PBX
After=network.target

[Service]
Type=forking
User=asterisk
Group=asterisk
ExecStart=/usr/sbin/asterisk -f -C /etc/asterisk/asterisk.conf
ExecReload=/usr/sbin/asterisk -rx 'core reload'
ExecStop=/usr/sbin/asterisk -rx 'core stop now'
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

# Перезагрузка systemd и включение автозапуска
sudo systemctl daemon-reload
sudo systemctl enable asterisk
```

### 8. Установка веб-интерфейса

```bash
# Переход в директорию веб-интерфейса
cd /opt/ip-telephony/web-interface

# Установка зависимостей Node.js
npm install --production

# Создание конфигурационного файла
cp config.example.js config.js

# Редактирование конфигурации (замените данные на свои)
sudo nano config.js
```

### 9. Настройка базы данных MySQL

```bash
# Запуск MySQL
sudo systemctl start mysql  # Ubuntu/Debian
# или
sudo systemctl start mariadb  # CentOS/RHEL

# Включение автозапуска
sudo systemctl enable mysql  # Ubuntu/Debian
# или  
sudo systemctl enable mariadb  # CentOS/RHEL

# Безопасная настройка MySQL
sudo mysql_secure_installation

# Создание базы данных для веб-интерфейса
sudo mysql -u root -p << 'EOF'
CREATE DATABASE asterisk_web;
CREATE USER 'asterisk_web'@'localhost' IDENTIFIED BY 'strongpassword123';
GRANT ALL PRIVILEGES ON asterisk_web.* TO 'asterisk_web'@'localhost';
FLUSH PRIVILEGES;
EXIT;
EOF
```

### 10. Создание systemd сервиса для веб-интерфейса

```bash
sudo tee /etc/systemd/system/asterisk-web.service > /dev/null << 'EOF'
[Unit]
Description=Asterisk Web Interface
After=network.target mysql.service asterisk.service

[Service]
Type=simple
User=asterisk
Group=asterisk
WorkingDirectory=/opt/ip-telephony/web-interface
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable asterisk-web
```

### 11. Настройка брандмауэра

#### Ubuntu/Debian (UFW):
```bash
# Включение UFW
sudo ufw --force enable

# Разрешение SSH
sudo ufw allow 22/tcp

# Разрешение HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Разрешение SIP
sudo ufw allow 5060/udp

# Разрешение RTP (диапазон портов для голоса)
sudo ufw allow 10000:20000/udp

# Разрешение веб-интерфейса
sudo ufw allow 3000/tcp

# Разрешение Manager Interface (только локально)
sudo ufw allow from 127.0.0.1 to any port 5038
```

#### CentOS/RHEL (firewalld):
```bash
# Запуск и включение firewalld
sudo systemctl start firewalld
sudo systemctl enable firewalld

# Разрешение служб
sudo firewall-cmd --permanent --add-service=ssh
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https

# Разрешение портов для VoIP
sudo firewall-cmd --permanent --add-port=5060/udp    # SIP
sudo firewall-cmd --permanent --add-port=10000-20000/udp  # RTP
sudo firewall-cmd --permanent --add-port=3000/tcp    # Веб-интерфейс

# Применение правил
sudo firewall-cmd --reload
```

### 12. Запуск всех служб

```bash
# Запуск Asterisk
sudo systemctl start asterisk

# Проверка статуса Asterisk
sudo systemctl status asterisk

# Запуск веб-интерфейса
sudo systemctl start asterisk-web

# Проверка статуса веб-интерфейса
sudo systemctl status asterisk-web

# Проверка портов
sudo netstat -tulpn | grep -E ':(3000|5060|5038)'
```

### 13. Первоначальная проверка

```bash
# Подключение к консоли Asterisk
sudo asterisk -r

# В консоли Asterisk выполните:
# core show version
# sip show peers
# core show channels
# exit

# Проверка логов
sudo tail -f /var/log/asterisk/messages

# Проверка веб-интерфейса
curl -I http://localhost:3000
```

## Настройка российских SIP-провайдеров

### Автоматическая настройка провайдеров
```bash
# Запуск скрипта настройки провайдеров
cd /opt/ip-telephony
sudo chmod +x scripts/setup-providers.sh
sudo ./scripts/setup-providers.sh
```

### Ручная настройка VoxLink (пример)
```bash
# Редактирование конфигурации SIP
sudo nano /etc/asterisk/sip.conf

# Добавьте в конец файла:
cat >> /etc/asterisk/sip.conf << 'EOF'

[voxlink-trunk]
type=friend
context=incoming
host=sip.voxlink.ru
port=5060
username=ВАШ_ЛОГИН
secret=ВАШ_ПАРОЛЬ
fromuser=ВАШ_ЛОГИН
fromdomain=sip.voxlink.ru
insecure=port,invite
canreinvite=no
nat=force_rport,comedia
qualify=yes
disallow=all
allow=ulaw
allow=alaw
allow=gsm
EOF

# Перезагрузка Asterisk
sudo systemctl reload asterisk
```

## Проверка работоспособности

### Проверка Asterisk
```bash
# Статус службы
sudo systemctl status asterisk

# Проверка SIP пиров
sudo asterisk -rx "sip show peers"

# Проверка загруженных модулей
sudo asterisk -rx "core show modules"

# Проверка статистики системы
sudo asterisk -rx "core show uptime"
```

### Проверка веб-интерфейса
```bash
# Статус службы
sudo systemctl status asterisk-web

# Проверка доступности
curl -I http://localhost:3000

# Проверка логов
sudo journalctl -u asterisk-web -f
```

### Тестирование соединения с провайдером
```bash
# В консоли Asterisk
sudo asterisk -r

# Проверка регистрации на провайдере
sip show registry

# Проверка качества соединения
sip qualify voxlink-trunk

# Тестовый звонок (замените номер на реальный)
originate Local/+79991234567@outbound-routing extension echo@test
```

## Автоматизация развертывания

### Создание полного скрипта установки
```bash
#!/bin/bash
# Создайте файл /opt/deploy-ip-telephony.sh

cat > /opt/deploy-ip-telephony.sh << 'EOF'
#!/bin/bash
set -e

echo "=== Развертывание IP-телефонии для российских номеров ==="

# Определение ОС
if [ -f /etc/debian_version ]; then
    OS="debian"
elif [ -f /etc/redhat-release ]; then
    OS="redhat"
else
    echo "Неподдерживаемая ОС"
    exit 1
fi

# Обновление системы
echo "Обновление системы..."
if [ "$OS" = "debian" ]; then
    apt update && apt upgrade -y
else
    dnf update -y
fi

# Установка зависимостей
echo "Установка зависимостей..."
if [ "$OS" = "debian" ]; then
    apt install -y git curl wget
else
    dnf install -y git curl wget
fi

# Загрузка проекта
cd /opt
git clone https://github.com/your-repo/ip-telephony.git
cd ip-telephony

# Запуск основного скрипта установки
chmod +x scripts/install.sh
./scripts/install.sh

echo "=== Установка завершена! ==="
echo "Веб-интерфейс: http://$(hostname -I | awk '{print $1}'):3000"
echo "Логин: admin"
echo "Пароль: admin123"
EOF

chmod +x /opt/deploy-ip-telephony.sh
```

### Запуск полной установки одной командой
```bash
# Загрузка и запуск
curl -sSL https://raw.githubusercontent.com/your-repo/ip-telephony/main/deploy-ip-telephony.sh | sudo bash
```

## Мониторинг и обслуживание

### Ежедневные проверки
```bash
# Статус всех служб
sudo systemctl status asterisk asterisk-web mysql

# Использование ресурсов
top -p $(pgrep asterisk)

# Проверка дискового пространства
df -h

# Проверка логов на ошибки
sudo grep -i error /var/log/asterisk/messages | tail -10
```

### Резервное копирование
```bash
# Создание резервной копии конфигурации
sudo tar -czf /backup/asterisk-config-$(date +%Y%m%d).tar.gz /etc/asterisk/

# Резервная копия базы данных
sudo mysqldump -u root -p asterisk_web > /backup/asterisk-web-$(date +%Y%m%d).sql
```

## Устранение неполадок

### Asterisk не запускается
```bash
# Проверка конфигурации
sudo asterisk -T

# Запуск в режиме отладки
sudo asterisk -cvvv

# Проверка логов
sudo tail -f /var/log/asterisk/messages
```

### Проблемы с веб-интерфейсом
```bash
# Проверка логов Node.js
sudo journalctl -u asterisk-web -f

# Проверка подключения к базе данных
mysql -u asterisk_web -p asterisk_web

# Перезапуск службы
sudo systemctl restart asterisk-web
```

### Проблемы с SIP
```bash
# Проверка конфигурации SIP
sudo asterisk -rx "sip show peers"

# Проверка NAT настроек
sudo asterisk -rx "sip show settings"

# Отладка SIP трафика
sudo asterisk -rx "sip set debug on"
```