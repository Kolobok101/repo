const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcrypt');
const AsteriskManager = require('asterisk-manager');

const app = express();
const PORT = process.env.PORT || 3000;

// Настройка безопасности
app.use(helmet());
app.use(cors());

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Настройка сессий
app.use(session({
    secret: 'your-secret-key-change-this',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false } // Установите true для HTTPS
}));

// Настройка шаблонизатора
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Подключение к Asterisk Manager Interface
let ami = null;
function connectToAsterisk() {
    ami = new AsteriskManager({
        port: 5038,
        host: 'localhost',
        username: 'admin',
        password: 'admin123'
    });

    ami.keepConnected();
    
    ami.on('connect', () => {
        console.log('Подключение к Asterisk Manager Interface установлено');
    });

    ami.on('error', (err) => {
        console.error('Ошибка AMI:', err);
    });
}

// Middleware для проверки авторизации
function requireAuth(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

// Маршруты
app.get('/', (req, res) => {
    if (req.session.user) {
        res.redirect('/dashboard');
    } else {
        res.redirect('/login');
    }
});

app.get('/login', (req, res) => {
    res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    
    // Простая проверка (в реальном проекте используйте базу данных)
    if (username === 'admin' && password === 'admin123') {
        req.session.user = { username, role: 'admin' };
        res.redirect('/dashboard');
    } else {
        res.render('login', { error: 'Неверный логин или пароль' });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.get('/dashboard', requireAuth, (req, res) => {
    res.render('dashboard', { user: req.session.user });
});

// API для получения статуса SIP пиров
app.get('/api/sip-peers', requireAuth, (req, res) => {
    if (!ami) {
        return res.json({ error: 'Нет подключения к Asterisk' });
    }

    ami.action('SIPpeers', {}, (err, response) => {
        if (err) {
            return res.json({ error: err.message });
        }
        res.json(response);
    });
});

// API для получения активных каналов
app.get('/api/channels', requireAuth, (req, res) => {
    if (!ami) {
        return res.json({ error: 'Нет подключения к Asterisk' });
    }

    ami.action('CoreShowChannels', {}, (err, response) => {
        if (err) {
            return res.json({ error: err.message });
        }
        res.json(response);
    });
});

// API для отправки команды в консоль Asterisk
app.post('/api/command', requireAuth, (req, res) => {
    const { command } = req.body;
    
    if (!ami) {
        return res.json({ error: 'Нет подключения к Asterisk' });
    }

    ami.action('Command', { Command: command }, (err, response) => {
        if (err) {
            return res.json({ error: err.message });
        }
        res.json(response);
    });
});

// Страница управления пользователями
app.get('/users', requireAuth, (req, res) => {
    res.render('users', { user: req.session.user });
});

// Страница настройки транков
app.get('/trunks', requireAuth, (req, res) => {
    res.render('trunks', { user: req.session.user });
});

// Страница статистики
app.get('/statistics', requireAuth, (req, res) => {
    res.render('statistics', { user: req.session.user });
});

// Страница настроек
app.get('/settings', requireAuth, (req, res) => {
    res.render('settings', { user: req.session.user });
});

// Обработка ошибок
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send('Что-то пошло не так!');
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Веб-интерфейс запущен на порту ${PORT}`);
    console.log(`Откройте http://localhost:${PORT} в браузере`);
    
    // Подключение к Asterisk
    connectToAsterisk();
});

module.exports = app;