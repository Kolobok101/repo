# Docker развертывание IP-телефонии

## Быстрый запуск с Docker

### Установка Docker
```bash
# Ubuntu/Debian
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Установка Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### Запуск одной командой
```bash
# Клонирование репозитория
git clone https://github.com/your-repo/ip-telephony.git
cd ip-telephony

# Запуск всех сервисов
docker-compose up -d

# Проверка статуса
docker-compose ps
```

### Конфигурация docker-compose.yml
```yaml
version: '3.8'

services:
  asterisk:
    build: ./docker/asterisk
    container_name: asterisk-pbx
    ports:
      - "5060:5060/udp"    # SIP
      - "10000-10100:10000-10100/udp"  # RTP
      - "5038:5038"        # AMI
    volumes:
      - ./asterisk:/etc/asterisk
      - asterisk_logs:/var/log/asterisk
      - asterisk_spool:/var/spool/asterisk
    networks:
      - voip_network
    restart: unless-stopped

  web-interface:
    build: ./docker/web
    container_name: asterisk-web
    ports:
      - "3000:3000"
    volumes:
      - ./web-interface:/app
    environment:
      - NODE_ENV=production
      - ASTERISK_HOST=asterisk
      - ASTERISK_PORT=5038
      - DB_HOST=mysql
      - DB_NAME=asterisk_web
      - DB_USER=asterisk
      - DB_PASSWORD=asterisk123
    depends_on:
      - asterisk
      - mysql
    networks:
      - voip_network
    restart: unless-stopped

  mysql:
    image: mysql:8.0
    container_name: asterisk-mysql
    environment:
      - MYSQL_ROOT_PASSWORD=rootpassword
      - MYSQL_DATABASE=asterisk_web
      - MYSQL_USER=asterisk
      - MYSQL_PASSWORD=asterisk123
    volumes:
      - mysql_data:/var/lib/mysql
    networks:
      - voip_network
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    container_name: asterisk-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./docker/nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./docker/nginx/ssl:/etc/nginx/ssl
    depends_on:
      - web-interface
    networks:
      - voip_network
    restart: unless-stopped

volumes:
  asterisk_logs:
  asterisk_spool:
  mysql_data:

networks:
  voip_network:
    driver: bridge
```

## Развертывание на облачных платформах

### AWS EC2
```bash
# 1. Создание EC2 инстанса
aws ec2 run-instances \
    --image-id ami-0c55b159cbfafe1d0 \
    --count 1 \
    --instance-type t3.medium \
    --key-name your-key-pair \
    --security-groups asterisk-sg \
    --user-data file://scripts/cloud-init.sh

# 2. Настройка Security Group
aws ec2 create-security-group \
    --group-name asterisk-sg \
    --description "Asterisk PBX Security Group"

aws ec2 authorize-security-group-ingress \
    --group-name asterisk-sg \
    --protocol tcp \
    --port 22 \
    --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
    --group-name asterisk-sg \
    --protocol tcp \
    --port 80 \
    --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
    --group-name asterisk-sg \
    --protocol tcp \
    --port 443 \
    --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
    --group-name asterisk-sg \
    --protocol udp \
    --port 5060 \
    --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
    --group-name asterisk-sg \
    --protocol udp \
    --port 10000-20000 \
    --cidr 0.0.0.0/0
```

### Google Cloud Platform
```bash
# 1. Создание VM инстанса
gcloud compute instances create asterisk-pbx \
    --zone=europe-west1-b \
    --machine-type=e2-medium \
    --image-family=ubuntu-2004-lts \
    --image-project=ubuntu-os-cloud \
    --boot-disk-size=50GB \
    --tags=asterisk-pbx \
    --metadata-from-file startup-script=scripts/cloud-init.sh

# 2. Настройка Firewall
gcloud compute firewall-rules create asterisk-sip \
    --allow udp:5060 \
    --source-ranges 0.0.0.0/0 \
    --target-tags asterisk-pbx

gcloud compute firewall-rules create asterisk-rtp \
    --allow udp:10000-20000 \
    --source-ranges 0.0.0.0/0 \
    --target-tags asterisk-pbx

gcloud compute firewall-rules create asterisk-web \
    --allow tcp:80,tcp:443 \
    --source-ranges 0.0.0.0/0 \
    --target-tags asterisk-pbx
```

### Yandex Cloud
```bash
# 1. Создание VM
yc compute instance create \
    --name asterisk-pbx \
    --zone ru-central1-a \
    --network-interface subnet-name=default-ru-central1-a,nat-ip-version=ipv4 \
    --create-boot-disk image-folder-id=standard-images,image-family=ubuntu-2004-lts,size=50 \
    --memory 4 \
    --cores 2 \
    --metadata-from-file user-data=scripts/cloud-init-yandex.yaml

# 2. Настройка Security Group
yc vpc security-group create \
    --name asterisk-sg \
    --description "Asterisk Security Group" \
    --network-name default

yc vpc security-group update-rules asterisk-sg \
    --add-rule "direction=ingress,port=22,protocol=tcp,v4-cidrs=[0.0.0.0/0]" \
    --add-rule "direction=ingress,port=80,protocol=tcp,v4-cidrs=[0.0.0.0/0]" \
    --add-rule "direction=ingress,port=443,protocol=tcp,v4-cidrs=[0.0.0.0/0]" \
    --add-rule "direction=ingress,port=5060,protocol=udp,v4-cidrs=[0.0.0.0/0]" \
    --add-rule "direction=ingress,port=10000-20000,protocol=udp,v4-cidrs=[0.0.0.0/0]"
```

## Kubernetes развертывание

### Подготовка манифестов
```yaml
# namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: asterisk-pbx

---
# configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: asterisk-config
  namespace: asterisk-pbx
data:
  sip.conf: |
    [general]
    context=default
    bindport=5060
    bindaddr=0.0.0.0
    # ... остальная конфигурация

---
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: asterisk-pbx
  namespace: asterisk-pbx
spec:
  replicas: 1
  selector:
    matchLabels:
      app: asterisk-pbx
  template:
    metadata:
      labels:
        app: asterisk-pbx
    spec:
      containers:
      - name: asterisk
        image: asterisk:20
        ports:
        - containerPort: 5060
          protocol: UDP
        - containerPort: 5038
        volumeMounts:
        - name: config
          mountPath: /etc/asterisk
        - name: logs
          mountPath: /var/log/asterisk
      volumes:
      - name: config
        configMap:
          name: asterisk-config
      - name: logs
        emptyDir: {}

---
# service.yaml
apiVersion: v1
kind: Service
metadata:
  name: asterisk-service
  namespace: asterisk-pbx
spec:
  type: LoadBalancer
  ports:
  - name: sip
    port: 5060
    protocol: UDP
  - name: ami
    port: 5038
    protocol: TCP
  selector:
    app: asterisk-pbx
```

### Развертывание в Kubernetes
```bash
# Применение манифестов
kubectl apply -f k8s/

# Проверка статуса
kubectl get pods -n asterisk-pbx
kubectl get services -n asterisk-pbx

# Получение внешнего IP
kubectl get service asterisk-service -n asterisk-pbx -o jsonpath='{.status.loadBalancer.ingress[0].ip}'
```

## Ansible автоматизация

### Playbook для установки
```yaml
# ansible/playbook.yml
---
- name: Установка Asterisk PBX
  hosts: asterisk_servers
  become: yes
  vars:
    asterisk_version: "20"
    asterisk_user: "asterisk"
    web_interface_port: 3000

  tasks:
    - name: Обновление пакетов
      apt:
        update_cache: yes
        upgrade: yes

    - name: Установка зависимостей
      apt:
        name:
          - build-essential
          - wget
          - subversion
          - git
          - unzip
          - nodejs
          - npm
          - mysql-server
        state: present

    - name: Создание пользователя asterisk
      user:
        name: "{{ asterisk_user }}"
        home: /var/lib/asterisk
        shell: /bin/bash
        system: yes

    - name: Загрузка Asterisk
      get_url:
        url: "http://downloads.asterisk.org/pub/telephony/asterisk/asterisk-{{ asterisk_version }}-current.tar.gz"
        dest: "/usr/src/asterisk-{{ asterisk_version }}.tar.gz"

    - name: Распаковка Asterisk
      unarchive:
        src: "/usr/src/asterisk-{{ asterisk_version }}.tar.gz"
        dest: /usr/src
        remote_src: yes
        creates: "/usr/src/asterisk-{{ asterisk_version }}"

    - name: Компиляция Asterisk
      shell: |
        cd /usr/src/asterisk-*
        ./configure --with-jansson-bundled
        make menuselect.makeopts
        make -j$(nproc)
        make install
        make samples
        make config
      args:
        creates: /usr/sbin/asterisk

    - name: Настройка прав доступа
      file:
        path: "{{ item }}"
        owner: "{{ asterisk_user }}"
        group: "{{ asterisk_user }}"
        recurse: yes
      loop:
        - /etc/asterisk
        - /var/lib/asterisk
        - /var/log/asterisk
        - /var/spool/asterisk

    - name: Копирование конфигурации
      copy:
        src: "{{ item.src }}"
        dest: "{{ item.dest }}"
        owner: "{{ asterisk_user }}"
        group: "{{ asterisk_user }}"
      loop:
        - { src: "../asterisk/sip.conf", dest: "/etc/asterisk/sip.conf" }
        - { src: "../asterisk/extensions.conf", dest: "/etc/asterisk/extensions.conf" }
        - { src: "../asterisk/asterisk.conf", dest: "/etc/asterisk/asterisk.conf" }

    - name: Создание systemd сервиса
      template:
        src: asterisk.service.j2
        dest: /etc/systemd/system/asterisk.service
      notify: reload systemd

    - name: Запуск и включение Asterisk
      systemd:
        name: asterisk
        state: started
        enabled: yes

  handlers:
    - name: reload systemd
      systemd:
        daemon_reload: yes
```

### Запуск Ansible
```bash
# Создание inventory
echo "[asterisk_servers]" > ansible/inventory
echo "your-server-ip ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/your-key.pem" >> ansible/inventory

# Запуск playbook
ansible-playbook -i ansible/inventory ansible/playbook.yml
```

## Terraform Infrastructure as Code

### Конфигурация для AWS
```hcl
# terraform/main.tf
provider "aws" {
  region = "eu-west-1"
}

resource "aws_instance" "asterisk_pbx" {
  ami           = "ami-0c55b159cbfafe1d0"
  instance_type = "t3.medium"
  key_name      = var.key_name

  vpc_security_group_ids = [aws_security_group.asterisk_sg.id]

  user_data = file("${path.module}/scripts/user-data.sh")

  tags = {
    Name = "Asterisk PBX"
  }
}

resource "aws_security_group" "asterisk_sg" {
  name_prefix = "asterisk-sg"

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 5060
    to_port     = 5060
    protocol    = "udp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 10000
    to_port     = 20000
    protocol    = "udp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

output "public_ip" {
  value = aws_instance.asterisk_pbx.public_ip
}
```

### Применение Terraform
```bash
# Инициализация
terraform init

# Планирование
terraform plan

# Применение
terraform apply

# Получение IP адреса
terraform output public_ip
```