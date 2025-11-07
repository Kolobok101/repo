#!/bin/bash

# Скрипт установки Asterisk PBX для российских провайдеров
# Поддерживает Ubuntu/Debian и CentOS/RHEL

echo "=========================================="
echo "Установка IP-телефонии для российских номеров"
echo "=========================================="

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

# Обновление системы
echo "Обновление системы..."
if [ "$OS" = "debian" ]; then
    apt-get update && apt-get upgrade -y
    apt-get install -y wget curl gnupg2 software-properties-common
elif [ "$OS" = "redhat" ]; then
    yum update -y
    yum install -y wget curl gnupg2 epel-release
fi

# Установка зависимостей
echo "Установка зависимостей..."
if [ "$OS" = "debian" ]; then
    apt-get install -y \
        build-essential \
        wget \
        subversion \
        git \
        unzip \
        python3 \
        python3-pip \
        nodejs \
        npm \
        mysql-server \
        apache2 \
        php \
        php-mysql \
        php-mbstring \
        php-xml \
        libapache2-mod-php \
        fail2ban \
        ufw
elif [ "$OS" = "redhat" ]; then
    yum groupinstall -y "Development Tools"
    yum install -y \
        wget \
        subversion \
        git \
        unzip \
        python3 \
        python3-pip \
        nodejs \
        npm \
        mariadb-server \
        httpd \
        php \
        php-mysql \
        php-mbstring \
        php-xml \
        fail2ban \
        firewalld
fi

# Создание пользователя asterisk
echo "Создание пользователя asterisk..."
useradd -m -d /var/lib/asterisk -s /bin/bash asterisk

# Загрузка и компиляция Asterisk
echo "Загрузка Asterisk..."
cd /usr/src
wget http://downloads.asterisk.org/pub/telephony/asterisk/asterisk-20-current.tar.gz
tar -xzf asterisk-20-current.tar.gz
cd asterisk-20.*/

# Установка дополнительных зависимостей для Asterisk
echo "Установка зависимостей Asterisk..."
if [ "$OS" = "debian" ]; then
    apt-get install -y \
        libssl-dev \
        libncurses5-dev \
        libnewt-dev \
        libxml2-dev \
        linux-headers-$(uname -r) \
        libsqlite3-dev \
        uuid-dev \
        libjansson-dev \
        libxml2-dev \
        libxslt1-dev
elif [ "$OS" = "redhat" ]; then
    yum install -y \
        openssl-devel \
        ncurses-devel \
        newt-devel \
        libxml2-devel \
        kernel-devel \
        sqlite-devel \
        libuuid-devel \
        jansson-devel \
        libxml2-devel \
        libxslt-devel
fi

# Настройка и компиляция Asterisk
echo "Настройка и компиляция Asterisk..."
./configure --with-jansson-bundled
make menuselect.makeopts
menuselect/menuselect \
    --enable app_macro \
    --enable chan_sip \
    --enable res_musiconhold \
    --enable CORE-SOUNDS-RU-ULAW \
    --enable CORE-SOUNDS-RU-ALAW \
    --enable CORE-SOUNDS-RU-GSM \
    menuselect.makeopts

# Компиляция (может занять много времени)
echo "Компиляция Asterisk (это может занять 20-30 минут)..."
make -j$(nproc)
make install
make config
make install-logrotate

# Установка образцов конфигурации
echo "Установка образцов конфигурации..."
make samples

# Создание systemd сервиса
echo "Создание systemd сервиса..."
cat > /etc/systemd/system/asterisk.service << 'EOF'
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

# Настройка прав доступа
echo "Настройка прав доступа..."
chown -R asterisk:asterisk /etc/asterisk
chown -R asterisk:asterisk /var/lib/asterisk
chown -R asterisk:asterisk /var/log/asterisk
chown -R asterisk:asterisk /var/spool/asterisk
chown -R asterisk:asterisk /usr/lib/asterisk

# Настройка Manager Interface
echo "Настройка Manager Interface..."
cat > /etc/asterisk/manager.conf << 'EOF'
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

# Копирование конфигурационных файлов
echo "Копирование конфигурационных файлов..."
PROJECT_DIR="/opt/ip-telephony"
mkdir -p $PROJECT_DIR

# Здесь должны быть скопированы файлы конфигурации
# cp asterisk/* /etc/asterisk/

# Настройка веб-интерфейса
echo "Настройка веб-интерфейса..."
cd $PROJECT_DIR
git clone https://github.com/your-repo/ip-telephony.git . || true
cd web-interface
npm install --production

# Создание systemd сервиса для веб-интерфейса
cat > /etc/systemd/system/asterisk-web.service << 'EOF'
[Unit]
Description=Asterisk Web Interface
After=network.target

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

# Настройка брандмауэра
echo "Настройка брандмауэра..."
if [ "$OS" = "debian" ]; then
    ufw allow 22/tcp
    ufw allow 80/tcp
    ufw allow 443/tcp
    ufw allow 5060/udp
    ufw allow 10000:20000/udp
    ufw --force enable
elif [ "$OS" = "redhat" ]; then
    systemctl enable firewalld
    systemctl start firewalld
    firewall-cmd --permanent --add-port=22/tcp
    firewall-cmd --permanent --add-port=80/tcp
    firewall-cmd --permanent --add-port=443/tcp
    firewall-cmd --permanent --add-port=5060/udp
    firewall-cmd --permanent --add-port=10000-20000/udp
    firewall-cmd --reload
fi

# Настройка автозапуска служб
echo "Настройка автозапуска служб..."
systemctl daemon-reload
systemctl enable asterisk
systemctl enable asterisk-web

if [ "$OS" = "debian" ]; then
    systemctl enable mysql
    systemctl enable apache2
elif [ "$OS" = "redhat" ]; then
    systemctl enable mariadb
    systemctl enable httpd
fi

# Запуск служб
echo "Запуск служб..."
if [ "$OS" = "debian" ]; then
    systemctl start mysql
    systemctl start apache2
elif [ "$OS" = "redhat" ]; then
    systemctl start mariadb
    systemctl start httpd
fi

systemctl start asterisk
systemctl start asterisk-web

echo "=========================================="
echo "Установка завершена!"
echo "=========================================="
echo "Веб-интерфейс: http://ваш-ip:3000"
echo "Логин: admin"
echo "Пароль: admin123"
echo ""
echo "Asterisk CLI: asterisk -r"
echo "Логи: /var/log/asterisk/"
echo ""
echo "Следующие шаги:"
echo "1. Настройте ваших SIP-провайдеров в файле /etc/asterisk/sip_trunks.conf"
echo "2. Добавьте пользователей в файл /etc/asterisk/sip.conf"
echo "3. Настройте маршрутизацию в файле /etc/asterisk/extensions.conf"
echo "4. Перезапустите Asterisk: systemctl restart asterisk"
echo "=========================================="