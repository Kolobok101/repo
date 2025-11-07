// Управление пользователями SIP

class UserManager {
    constructor() {
        this.users = [];
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadUsers();
    }

    bindEvents() {
        // Форма добавления пользователя
        const addUserForm = document.getElementById('add-user-form');
        if (addUserForm) {
            addUserForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addUser(new FormData(addUserForm));
            });
        }

        // Модальное окно редактирования
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-edit-user')) {
                this.editUser(e.target.dataset.userId);
            }
            
            if (e.target.classList.contains('btn-delete-user')) {
                this.deleteUser(e.target.dataset.userId);
            }
            
            if (e.target.classList.contains('btn-generate-password')) {
                this.generatePassword();
            }
        });

        // Поиск пользователей
        const searchInput = document.getElementById('user-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterUsers(e.target.value);
            });
        }
    }

    async loadUsers() {
        try {
            const response = await fetch('/api/users');
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }
            
            this.users = data.users || [];
            this.renderUsers();
            
        } catch (error) {
            console.error('Ошибка загрузки пользователей:', error);
            asteriskManager.showNotification('danger', 'Ошибка загрузки пользователей');
        }
    }

    renderUsers() {
        const container = document.getElementById('users-table-body');
        if (!container) return;

        if (this.users.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted">
                        Нет зарегистрированных пользователей
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        this.users.forEach(user => {
            const status = user.status === 'online' ? 'success' : 'secondary';
            const statusText = user.status === 'online' ? 'Онлайн' : 'Офлайн';
            
            html += `
                <tr data-user-id="${user.extension}" data-searchable="users">
                    <td>
                        <strong>${user.extension}</strong>
                    </td>
                    <td>
                        ${user.name || 'Без имени'}
                        ${user.email ? `<br><small class="text-muted">${user.email}</small>` : ''}
                    </td>
                    <td>
                        <span class="badge bg-${status}">${statusText}</span>
                    </td>
                    <td>
                        ${user.lastActivity || 'Никогда'}
                    </td>
                    <td>
                        <div class="btn-group" role="group">
                            <button class="btn btn-sm btn-outline-info btn-call-user" data-extension="${user.extension}" title="Позвонить">
                                <i class="fas fa-phone"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-primary btn-edit-user" data-user-id="${user.extension}" title="Редактировать">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-danger btn-delete-user" data-user-id="${user.extension}" title="Удалить">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        container.innerHTML = html;
        
        // Обновляем счетчик
        const totalUsers = document.getElementById('total-users');
        if (totalUsers) {
            totalUsers.textContent = this.users.length;
        }
    }

    async addUser(formData) {
        try {
            const userData = Object.fromEntries(formData);
            
            // Валидация
            if (!this.validateUser(userData)) {
                return;
            }

            const response = await fetch('/api/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(userData)
            });

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            asteriskManager.showNotification('success', 'Пользователь добавлен успешно');
            
            // Очищаем форму
            document.getElementById('add-user-form').reset();
            
            // Перезагружаем список
            this.loadUsers();
            
        } catch (error) {
            console.error('Ошибка добавления пользователя:', error);
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    async editUser(userId) {
        try {
            const user = this.users.find(u => u.extension === userId);
            if (!user) {
                throw new Error('Пользователь не найден');
            }

            // Заполняем модальное окно
            const modal = new bootstrap.Modal(document.getElementById('editUserModal'));
            
            document.getElementById('edit-extension').value = user.extension;
            document.getElementById('edit-name').value = user.name || '';
            document.getElementById('edit-email').value = user.email || '';
            document.getElementById('edit-context').value = user.context || 'internal';
            
            modal.show();
            
        } catch (error) {
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    async deleteUser(userId) {
        if (!confirm(`Удалить пользователя ${userId}?`)) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${userId}`, {
                method: 'DELETE'
            });

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            asteriskManager.showNotification('success', 'Пользователь удален');
            this.loadUsers();
            
        } catch (error) {
            console.error('Ошибка удаления пользователя:', error);
            asteriskManager.showNotification('danger', `Ошибка: ${error.message}`);
        }
    }

    generatePassword() {
        const length = 12;
        const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
        let password = '';
        
        for (let i = 0; i < length; i++) {
            password += charset.charAt(Math.floor(Math.random() * charset.length));
        }
        
        const passwordField = document.getElementById('user-password') || document.getElementById('edit-password');
        if (passwordField) {
            passwordField.value = password;
        }
        
        asteriskManager.showNotification('info', 'Пароль сгенерирован');
    }

    validateUser(userData) {
        // Проверка номера
        if (!userData.extension || !/^\d{3,4}$/.test(userData.extension)) {
            asteriskManager.showNotification('danger', 'Номер должен содержать 3-4 цифры');
            return false;
        }

        // Проверка имени
        if (!userData.name || userData.name.trim().length < 2) {
            asteriskManager.showNotification('danger', 'Имя должно содержать минимум 2 символа');
            return false;
        }

        // Проверка пароля
        if (!userData.secret || userData.secret.length < 6) {
            asteriskManager.showNotification('danger', 'Пароль должен содержать минимум 6 символов');
            return false;
        }

        // Проверка email (если указан)
        if (userData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userData.email)) {
            asteriskManager.showNotification('danger', 'Некорректный email адрес');
            return false;
        }

        return true;
    }

    filterUsers(query) {
        const rows = document.querySelectorAll('[data-searchable="users"]');
        const searchQuery = query.toLowerCase();

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            if (text.includes(searchQuery)) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('/users')) {
        window.userManager = new UserManager();
    }
});