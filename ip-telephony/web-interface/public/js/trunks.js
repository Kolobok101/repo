// Управление SIP транками

class TrunksManager {
    constructor() {
        this.trunks = [];
        this.providers = {
            'mts': {
                name: 'МТС',
                host: 'sip.mts.ru',
                port: 5060,
                icon: 'fas fa-sim-card'
            },
            'beeline': {
                name: 'Билайн',
                host: 'sip.beeline.ru',
                port: 5060,
                icon: 'fas fa-mobile-alt'
            },
            'megafon': {
                name: 'Мегафон',
                host: 'sip.megafon.ru',
                port: 5060,
                icon: 'fas fa-signal'
            },
            'voxlink': {
                name: 'VoxLink',
                host: 'sip.voxlink.ru',
                port: 5060,
                icon: 'fas fa-phone-volume'
            },
            'zadarma': {
                name: 'Zadarma',
                host: 'sip.zadarma.com',
                port: 5060,
                icon: 'fas fa-globe'
            }
        };
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadTrunks();
        this.populateProviderSelect();
    }

    bindEvents() {
        // Форма добавления транка
        const addTrunkForm = document.getElementById('add-trunk-form');
        if (addTrunkForm) {
            addTrunkForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addTrunk(new FormData(addTrunkForm));
            });
        }

        // Кнопки действий
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-test-trunk')) {
                this.testTrunk(e.target.dataset.trunkId);
            }
            
            if (e.target.classList.contains('btn-edit-trunk')) {
                this.editTrunk(e.target.dataset.trunkId);
            }
            
            if (e.target.classList.contains('btn-delete-trunk')) {
                this.deleteTrunk(e.target.dataset.trunkId);
            }
            
            if (e.target.classList.contains('btn-toggle-trunk')) {
                this.toggleTrunk(e.target.dataset.trunkId);
            }
        });

        // Выбор провайдера
        const providerSelect = document.getElementById('provider-select');
        if (providerSelect) {
            providerSelect.addEventListener('change', (e) => {
                this.fillProviderData(e.target.value);
            });
        }
    }

    async loadTrunks() {
        try {
            const response = await fetch('/api/trunks');
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }
            
            this.trunks = data.trunks || [];
            this.renderTrunks();
            
        } catch (error) {
            console.error('Ошибка загрузки транков:', error);
            asteriskManager.showNotification('danger', 'Ошибка загрузки транков');
        }
    }

    renderTrunks() {
        const container = document.getElementById('trunks-table-body');
        if (!container) return;

        if (this.trunks.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted">
                        Нет настроенных транков
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        this.trunks.forEach(trunk => {
            const provider = this.providers[trunk.provider] || { name: trunk.provider, icon: 'fas fa-phone' };
            const status = this.getTrunkStatus(trunk);
            
            html += `
                <tr data-trunk-id="${trunk.id}">
                    <td>
                        <i class="${provider.icon} me-2"></i>
                        ${provider.name}
                    </td>
                    <td>${trunk.name}</td>
                    <td>${trunk.host}:${trunk.port || 5060}</td>
                    <td>${trunk.username}</td>
                    <td>
                        <span class="badge bg-${status.class}">${status.text}</span>
                        ${status.latency ? `<br><small class="text-muted">${status.latency}ms</small>` : ''}
                    </td>
                    <td>
                        <small class="text-muted">${trunk.lastCheck || 'Никогда'}</small>
                    </td>
                    <td>
                        <div class="btn-group" role="group">
                            <button class="btn btn-sm btn-outline-success btn-test-trunk" data-trunk-id="${trunk.id}" title="Тестировать">
                                <i class="fas fa-vial"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-primary btn-edit-trunk" data-trunk-id="${trunk.id}" title="Редактировать">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-warning btn-toggle-trunk" data-trunk-id="${trunk.id}" title="Включить/Отключить">
                                <i class="fas fa-power-off"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-danger btn-delete-trunk" data-trunk-id="${trunk.id}" title="Удалить">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        container.innerHTML = html;
        
        // Обновляем статистику
        this.updateTrunksStats();
    }

    getTrunkStatus(trunk) {
        // Имитация статуса (в реальном приложении данные приходят с сервера)
        const statuses = [
            { class: 'success', text: 'Подключен', latency: Math.floor(Math.random() * 100) + 50 },
            { class: 'danger', text: 'Не подключен' },
            { class: 'warning', text: 'Проблемы' },
            { class: 'secondary', text: 'Отключен' }
        ];
        
        return trunk.status === 'online' ? statuses[0] : statuses[Math.floor(Math.random() * 3) + 1];
    }

    populateProviderSelect() {
        const select = document.getElementById('provider-select');
        if (!select) return;

        let options = '<option value="">Выберите провайдера...</option>';
        
        Object.keys(this.providers).forEach(key => {
            const provider = this.providers[key];
            options += `<option value="${key}">${provider.name}</option>`;
        });
        
        options += '<option value="custom">Другой провайдер</option>';
        
        select.innerHTML = options;
    }

    fillProviderData(providerKey) {
        const provider = this.providers[providerKey];
        if (!provider) return;

        // Заполняем поля формы данными провайдера
        const hostField = document.getElementById('trunk-host');
        const portField = document.getElementById('trunk-port');
        const nameField = document.getElementById('trunk-name');

        if (hostField) hostField.value = provider.host;
        if (portField) portField.value = provider.port;
        if (nameField && !nameField.value) {
            nameField.value = provider.name + ' Trunk';
        }
    }

    async addTrunk(formData) {
        try {
            const trunkData = Object.fromEntries(formData);
            
            // Валидация
            if (!this.validateTrunk(trunkData)) {
                return;
            }

            const response = await fetch('/api/trunks', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(trunkData)
            });

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            asteriskManager.showNotification('success', 'Транк добавлен успешно');
            
            // Очищаем форму
            document.getElementById('add-trunk-form').reset();
            
            // Перезагружаем список
            this.loadTrunks();
            
        } catch (error) {
            console.error('Ошибка добавления транка:', error);
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    async testTrunk(trunkId) {
        const trunk = this.trunks.find(t => t.id === trunkId);
        if (!trunk) return;

        try {
            asteriskManager.showNotification('info', `Тестирование транка ${trunk.name}...`);
            
            const response = await fetch('/api/trunks/test', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ trunkId: trunkId })
            });

            const result = await response.json();
            
            if (result.success) {
                asteriskManager.showNotification('success', 
                    `Транк ${trunk.name} работает корректно. Задержка: ${result.latency}ms`);
            } else {
                asteriskManager.showNotification('danger', 
                    `Ошибка транка ${trunk.name}: ${result.error}`);
            }
            
            // Обновляем статус в таблице
            this.loadTrunks();
            
        } catch (error) {
            asteriskManager.showNotification('danger', `Ошибка тестирования: ${error.message}`);
        }
    }

    async editTrunk(trunkId) {
        try {
            const trunk = this.trunks.find(t => t.id === trunkId);
            if (!trunk) {
                throw new Error('Транк не найден');
            }

            // Заполняем модальное окно редактирования
            const modal = new bootstrap.Modal(document.getElementById('editTrunkModal'));
            
            document.getElementById('edit-trunk-id').value = trunk.id;
            document.getElementById('edit-trunk-name').value = trunk.name;
            document.getElementById('edit-trunk-host').value = trunk.host;
            document.getElementById('edit-trunk-port').value = trunk.port || 5060;
            document.getElementById('edit-trunk-username').value = trunk.username;
            document.getElementById('edit-trunk-context').value = trunk.context || 'incoming';
            
            modal.show();
            
        } catch (error) {
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    async deleteTrunk(trunkId) {
        const trunk = this.trunks.find(t => t.id === trunkId);
        if (!trunk) return;

        if (!confirm(`Удалить транк ${trunk.name}?`)) {
            return;
        }

        try {
            const response = await fetch(`/api/trunks/${trunkId}`, {
                method: 'DELETE'
            });

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            asteriskManager.showNotification('success', 'Транк удален');
            this.loadTrunks();
            
        } catch (error) {
            console.error('Ошибка удаления транка:', error);
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    async toggleTrunk(trunkId) {
        const trunk = this.trunks.find(t => t.id === trunkId);
        if (!trunk) return;

        try {
            const response = await fetch(`/api/trunks/${trunkId}/toggle`, {
                method: 'POST'
            });

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            const newStatus = trunk.enabled ? 'отключен' : 'включен';
            asteriskManager.showNotification('success', `Транк ${trunk.name} ${newStatus}`);
            this.loadTrunks();
            
        } catch (error) {
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    validateTrunk(trunkData) {
        // Проверка имени
        if (!trunkData.name || trunkData.name.trim().length < 2) {
            asteriskManager.showNotification('danger', 'Имя транка должно содержать минимум 2 символа');
            return false;
        }

        // Проверка хоста
        if (!trunkData.host || trunkData.host.trim().length < 3) {
            asteriskManager.showNotification('danger', 'Некорректный адрес сервера');
            return false;
        }

        // Проверка порта
        const port = parseInt(trunkData.port);
        if (isNaN(port) || port < 1 || port > 65535) {
            asteriskManager.showNotification('danger', 'Некорректный порт (1-65535)');
            return false;
        }

        // Проверка логина
        if (!trunkData.username || trunkData.username.trim().length < 2) {
            asteriskManager.showNotification('danger', 'Логин должен содержать минимум 2 символа');
            return false;
        }

        // Проверка пароля
        if (!trunkData.secret || trunkData.secret.length < 4) {
            asteriskManager.showNotification('danger', 'Пароль должен содержать минимум 4 символа');
            return false;
        }

        return true;
    }

    updateTrunksStats() {
        const totalTrunks = this.trunks.length;
        const activeTrunks = this.trunks.filter(t => t.status === 'online').length;
        
        const totalElement = document.getElementById('total-trunks');
        const activeElement = document.getElementById('active-trunks');
        
        if (totalElement) totalElement.textContent = totalTrunks;
        if (activeElement) activeElement.textContent = activeTrunks;
    }

    // Массовое тестирование всех транков
    async testAllTrunks() {
        asteriskManager.showNotification('info', 'Тестирование всех транков...');
        
        for (const trunk of this.trunks) {
            await this.testTrunk(trunk.id);
            // Небольшая задержка между тестами
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        asteriskManager.showNotification('success', 'Тестирование завершено');
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('/trunks')) {
        window.trunksManager = new TrunksManager();
    }
});