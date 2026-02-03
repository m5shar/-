const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Раздаём статические файлы
app.use(express.static(__dirname));

// Стартовая страница
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/room', (req, res) => {
    res.sendFile(path.join(__dirname, 'room.html'));
});

// Хранилище пользователей
const users = new Map();

wss.on('connection', (ws) => {
    console.log('Новый пользователь подключился');
    
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            switch (data.type) {
                case 'join':
                    users.set(ws, {
                        id: generateId(),
                        username: data.username
                    });
                    broadcastUsers();
                    break;
                    
                case 'chat':
                    const user = users.get(ws);
                    if (user) {
                        broadcast({
                            type: 'chat',
                            username: user.username,
                            message: data.message,
                            timestamp: new Date().toISOString()
                        });
                    }
                    break;
                    
                case 'webrtc-signal':
                    // Пересылаем WebRTC сигналы другим пользователям
                    broadcastToOthers(ws, message);
                    break;
            }
        } catch (err) {
            console.error('Ошибка обработки сообщения:', err);
        }
    });
    
    ws.on('close', () => {
        if (users.has(ws)) {
            console.log('Пользователь отключился');
            users.delete(ws);
            broadcastUsers();
        }
    });
});

function broadcastUsers() {
    const userList = Array.from(users.values());
    broadcast({
        type: 'users',
        users: userList
    });
}

function broadcast(message) {
    const data = JSON.stringify(message);
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(data);
        }
    });
}

function broadcastToOthers(sender, message) {
    wss.clients.forEach((client) => {
        if (client !== sender && client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`✅ Сервер запущен: http://localhost:${PORT}`);
    console.log(`🔗 Откройте в браузере: http://localhost:${PORT}`);
    console.log(`📱 Поделитесь этой ссылкой с друзьями!`);
});