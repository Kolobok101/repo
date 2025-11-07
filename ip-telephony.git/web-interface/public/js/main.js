// Основной JavaScript для IP-телефонии

class AsteriskManager {
    constructor() {
        this.socket = null;
        this.apiBase = '/api';
        this.notifications = [];
        this.init();
    }

    // Инициализация
    init() {
        this.initSocketIO();
        this.bindEvents();
        this.loadDashboardData();
        this.startAutoRefresh();
    }

    // Инициализация Socket.IO
    initSocketIO() {
        if (typeof io !== 'undefined') {
            this.socket = io();
            
            this.socket.on('connect', () => {
                console.log('Подключение к серверу установлено');
                this.showNotification('success', 'Подключение установлено');
            });

            this.socket.on('disconnect', () => {
                console.log('Соединение с сервером потеряно');
                this.showNotification('warning', 'Соединение потеряно');
            });

            this.socket.on('asterisk-event', (data) => {
                this.handleAsteriskEvent(data);
            });

            this.socket.on('call-update', (data) => {
                this.updateCallStatus(data);
            });
        }
    }

    // Привязка событий
    bindEvents() {
        // Обработка форм
        document.addEventListener('submit', (e) => {
            if (e.target.classList.contains('ajax-form')) {
                e.preventDefault();
                this.handleFormSubmit(e.target);
            }
        });

        // Обработка кликов по кнопкам
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-test-trunk')) {
                this.testTrunk(e.target.dataset.trunk);
            }
            
            if (e.target.classList.contains('btn-hangup-call')) {
                this.hangupCall(e.target.dataset.channel);
            }
            
            if (e.target.classList.contains('btn-reload-asterisk')) {
                this.reloadAsterisk();
            }
        });

        // Поиск в реальном времени
        const searchInputs = document.querySelectorAll('[data-live-search]');
        searchInputs.forEach(input => {
            input.addEventListener('input', (e) => {
                this.performLiveSearch(e.target);
            });
        });
    }

    // API методы
    async apiCall(endpoint, method = 'GET', data = null) {
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (data) {
            options.body = JSON.stringify(data);
        }

        try {
            const response = await fetch(`${this.apiBase}${endpoint}`, options);
            const result = await response.json();
            
            if (!response.ok) {
                throw new Error(result.error || 'Ошибка API');
            }
            
            return result;
        } catch (error) {
            console.error('Ошибка API:', error);
            this.showNotification('danger', `Ошибка: ${error.message}`);
            throw error;
        }
    }

    // Загрузка данных панели управления
    async loadDashboardData() {
        try {
            this.showLoading('dashboard-content');
            
            const [peers, channels, trunks] = await Promise.all([
                this.apiCall('/sip-peers'),
                this.apiCall('/channels'),
                this.apiCall('/trunks-status')
            ]);

            this.updateSIPPeers(peers);
            this.updateActiveChannels(channels);
            this.updateTrunksStatus(trunks);
            
        } catch (error) {
            console.error('Ошибка загрузки данных:', error);
        } finally {
            this.hideLoading('dashboard-content');
        }
    }

    // Обновление SIP пиров
    updateSIPPeers(data) {
        const container = document.getElementById('sip-peers-list');
        if (!container) return;

        if (data.error) {
            container.innerHTML = `<div class="alert alert-warning">${data.error}</div>`;
            return;
        }

        let html = '';
        if (data.peers && data.peers.length > 0) {
            data.peers.forEach(peer => {
                const status = peer.status === 'OK' ? 'online' : 'offline';
                const statusText = peer.status === 'OK' ? 'Онлайн' : 'Офлайн';
                
                html += `
                    <div class="row align-items-center mb-2">
                        <div class="col-4">
                            <strong>${peer.name}</strong><br>
                            <small class="text-muted">${peer.callerid || 'Без имени'}</small>
                        </div>
                        <div class="col-4">
                            <span class="status-indicator ${status}"></span>
                            <span class="status-${status}">${statusText}</span>
                        </div>
                        <div class="col-4">
                            <button class="btn btn-sm btn-outline-primary" onclick="asteriskManager.callUser('${peer.name}')">
                                <i class="fas fa-phone"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="asteriskManager.kickUser('${peer.name}')">
                                <i class="fas fa-user-times"></i>
                            </button>
                        </div>
                    </div>
                    ${data.peers.indexOf(peer) < data.peers.length - 1 ? '<hr>' : ''}
                `;
            });
        } else {
            html = '<div class="text-muted">Нет подключенных пользователей</div>';
        }

        container.innerHTML = html;
        
        // Обновляем счетчик
        const counter = document.getElementById('sip-peers');
        if (counter) {
            counter.textContent = data.peers ? data.peers.length : 0;
        }
    }

    // Обновление активных каналов
    updateActiveChannels(data) {
        const container = document.getElementById('active-calls-list');
        if (!container) return;

        if (data.error) {
            container.innerHTML = `<div class="alert alert-warning">${data.error}</div>`;
            return;
        }

        let html = '';
        if (data.channels && data.channels.length > 0) {
            data.channels.forEach(channel => {
                html += `
                    <div class="row align-items-center mb-2">
                        <div class="col-6">
                            <strong>${channel.callerid}</strong><br>
                            <small class="text-muted">${channel.channel}</small>
                        </div>
                        <div class="col-3">
                            <span class="badge bg-success">Активен</span>
                        </div>
                        <div class="col-3">
                            <button class="btn btn-sm btn-outline-danger btn-hangup-call" data-channel="${channel.channel}">
                                <i class="fas fa-phone-slash"></i>
                            </button>
                        </div>
                    </div>
                    ${data.channels.indexOf(channel) < data.channels.length - 1 ? '<hr>' : ''}
                `;
            });
        } else {
            html = '<div class="text-muted">Нет активных звонков</div>';
        }

        container.innerHTML = html;
        
        // Обновляем счетчик
        const counter = document.getElementById('active-channels');
        if (counter) {
            counter.textContent = data.channels ? data.channels.length : 0;
        }
    }

    // Обновление статуса транков
    updateTrunksStatus(data) {
        const container = document.getElementById('trunks-table');
        if (!container) return;

        if (data.error) {
            console.error('Ошибка загрузки транков:', data.error);
            return;
        }

        // Здесь можно обновить статус транков в таблице
        // Пока используем статические данные из HTML
    }

    // Тестирование транка
    async testTrunk(trunkName) {
        try {
            this.showNotification('info', `Тестирование транка ${trunkName}...`);
            
            const result = await this.apiCall('/test-trunk', 'POST', { trunk: trunkName });
            
            if (result.success) {
                this.showNotification('success', `Транк ${trunkName} работает корректно`);
            } else {
                this.showNotification('danger', `Ошибка транка ${trunkName}: ${result.error}`);
            }
        } catch (error) {
            this.showNotification('danger', `Ошибка тестирования транка: ${error.message}`);
        }
    }

    // Завершение звонка
    async hangupCall(channel) {
        try {
            await this.apiCall('/hangup-call', 'POST', { channel: channel });
            this.showNotification('success', 'Звонок завершен');
            this.loadDashboardData(); // Обновляем данные
        } catch (error) {
            this.showNotification('danger', `Ошибка завершения звонка: ${error.message}`);
        }
    }

    // Звонок пользователю
    async callUser(extension) {
        const targetNumber = prompt('Введите номер для звонка:');
        if (!targetNumber) return;

        try {
            await this.apiCall('/originate-call', 'POST', {
                extension: extension,
                number: targetNumber
            });
            this.showNotification('success', 'Звонок инициирован');
        } catch (error) {
            this.showNotification('danger', `Ошибка инициации звонка: ${error.message}`);
        }
    }

    // Отключение пользователя
    async kickUser(extension) {
        if (!confirm(`Отключить пользователя ${extension}?`)) return;

        try {
            await this.apiCall('/kick-user', 'POST', { extension: extension });
            this.showNotification('success', `Пользователь ${extension} отключен`);
            this.loadDashboardData(); // Обновляем данные
        } catch (error) {
            this.showNotification('danger', `Ошибка отключения пользователя: ${error.message}`);
        }
    }

    // Перезагрузка Asterisk
    async reloadAsterisk() {
        if (!confirm('Перезагрузить конфигурацию Asterisk?')) return;

        try {
            this.showNotification('info', 'Перезагрузка Asterisk...');
            await this.apiCall('/reload-asterisk', 'POST');
            this.showNotification('success', 'Asterisk перезагружен');
        } catch (error) {
            this.showNotification('danger', `Ошибка перезагрузки: ${error.message}`);
        }
    }

    // Обработка событий Asterisk
    handleAsteriskEvent(data) {
        console.log('Событие Asterisk:', data);
        
        switch (data.event) {
            case 'PeerStatus':
                this.loadDashboardData();
                break;
            case 'NewChannel':
            case 'Hangup':
                this.loadDashboardData();
                break;
            default:
                console.log('Неизвестное событие:', data.event);
        }
    }

    // Обновление статуса звонка
    updateCallStatus(data) {
        // Обновление интерфейса при изменении статуса звонка
        this.loadDashboardData();
    }

    // Обработка отправки форм
    async handleFormSubmit(form) {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        const action = form.action;
        const method = form.method || 'POST';

        try {
            this.showLoading(form);
            const result = await this.apiCall(action, method, data);
            
            this.showNotification('success', 'Данные сохранены');
            
            // Если это форма добавления пользователя, очищаем её
            if (form.id === 'add-user-form') {
                form.reset();
                this.loadDashboardData();
            }
            
        } catch (error) {
            this.showNotification('danger', `Ошибка: ${error.message}`);
        } finally {
            this.hideLoading(form);
        }
    }

    // Живой поиск
    performLiveSearch(input) {
        const query = input.value.toLowerCase();
        const target = input.dataset.liveSearch;
        const items = document.querySelectorAll(`[data-searchable="${target}"]`);

        items.forEach(item => {
            const text = item.textContent.toLowerCase();
            if (text.includes(query)) {
                item.style.display = '';
            } else {
                item.style.display = 'none';
            }
        });
    }

    // Автообновление данных
    startAutoRefresh() {
        setInterval(() => {
            if (document.visibilityState === 'visible') {
                this.loadDashboardData();
            }
        }, 30000); // Обновляем каждые 30 секунд
    }

    // Показать уведомление
    showNotification(type, message, duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification alert alert-${type} show`;
        notification.innerHTML = `
            <div class="d-flex align-items-center">
                <div class="flex-grow-1">${message}</div>
                <button type="button" class="btn-close" onclick="this.parentElement.parentElement.remove()"></button>
            </div>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, duration);
    }

    // Показать индикатор загрузки
    showLoading(target) {
        if (typeof target === 'string') {
            target = document.getElementById(target);
        }
        
        if (target) {
            const spinner = document.createElement('div');
            spinner.className = 'loading-overlay';
            spinner.innerHTML = '<div class="loading-spinner"></div>';
            target.style.position = 'relative';
            target.appendChild(spinner);
        }
    }

    // Скрыть индикатор загрузки
    hideLoading(target) {
        if (typeof target === 'string') {
            target = document.getElementById(target);
        }
        
        if (target) {
            const overlay = target.querySelector('.loading-overlay');
            if (overlay) {
                overlay.remove();
            }
        }
    }

    // Форматирование времени
    formatTime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        } else {
            return `${minutes}:${secs.toString().padStart(2, '0')}`;
        }
    }

    // Форматирование номера телефона
    formatPhoneNumber(number) {
        // Российские номера
        if (number.startsWith('+7')) {
            return number.replace(/(\+7)(\d{3})(\d{3})(\d{2})(\d{2})/, '$1 ($2) $3-$4-$5');
        }
        
        if (number.startsWith('8') && number.length === 11) {
            return number.replace(/8(\d{3})(\d{3})(\d{2})(\d{2})/, '+7 ($1) $2-$3-$4');
        }
        
        return number;
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    window.asteriskManager = new AsteriskManager();
});

// Дополнительные утилиты
const Utils = {
    // Копирование в буфер обмена
    copyToClipboard: (text) => {
        navigator.clipboard.writeText(text).then(() => {
            asteriskManager.showNotification('success', 'Скопировано в буфер обмена');
        });
    },

    // Экспорт данных в CSV
    exportToCSV: (data, filename) => {
        const csv = data.map(row => Object.values(row).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
    },

    // Валидация номера телефона
    validatePhoneNumber: (number) => {
        const patterns = [
            /^\+7\d{10}$/,           // +7XXXXXXXXXX
            /^8\d{10}$/,             // 8XXXXXXXXXX
            /^7\d{10}$/,             // 7XXXXXXXXXX
            /^\d{3,4}$/              // Короткие номера
        ];
        
        return patterns.some(pattern => pattern.test(number));
    }
};