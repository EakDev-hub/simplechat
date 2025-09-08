require('dotenv').config();
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const Redis = require('ioredis');
const cors = require('cors');
const helmet = require('helmet');
const { v4: uuidv4 } = require('uuid');

// Initialize Express app
const app = express();
const server = createServer(app);

// Configuration
const PORT = process.env.PORT || 3000;
const REDIS_HOST = process.env.REDIS_HOST || 'redis';
const REDIS_PORT = process.env.REDIS_PORT || 6379;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || '';

// Middleware
app.use(helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false
}));

app.use(cors({
    origin: ["http://localhost:8080", "http://frontend:80"],
    methods: ["GET", "POST"],
    credentials: true
}));

app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Basic API endpoint
app.get('/api/status', (req, res) => {
    res.json({
        message: 'Chat server is running',
        connectedUsers: Object.keys(users).length,
        timestamp: new Date().toISOString()
    });
});

// Initialize Redis clients
const pubClient = new Redis({
    host: REDIS_HOST,
    port: REDIS_PORT,
    password: REDIS_PASSWORD,
    retryDelayOnFailover: 100,
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
});

const subClient = pubClient.duplicate();

// Initialize Socket.IO with Redis adapter
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:8080", "http://frontend:80"],
        methods: ["GET", "POST"],
        credentials: true
    },
    transports: ['websocket', 'polling']
});

// Store connected users
const users = {};
const userSockets = {};

// Redis connection handlers
pubClient.on('connect', () => {
    console.log('✅ Connected to Redis (pub)');
});

subClient.on('connect', () => {
    console.log('✅ Connected to Redis (sub)');
});

pubClient.on('error', (err) => {
    console.error('❌ Redis pub client error:', err);
});

subClient.on('error', (err) => {
    console.error('❌ Redis sub client error:', err);
});

// Setup Redis adapter for Socket.IO
io.adapter(createAdapter(pubClient, subClient));

// Chat message handling
const ChatHandler = {
    async saveMessage(messageData) {
        try {
            const messageId = uuidv4();
            const message = {
                id: messageId,
                ...messageData,
                timestamp: new Date().toISOString()
            };
            
            // Save to Redis list (keep last 100 messages)
            await pubClient.lpush('chat:messages', JSON.stringify(message));
            await pubClient.ltrim('chat:messages', 0, 99);
            
            return message;
        } catch (error) {
            console.error('Error saving message:', error);
            return null;
        }
    },

    async getChatHistory(limit = 50) {
        try {
            const messages = await pubClient.lrange('chat:messages', 0, limit - 1);
            return messages.map(msg => JSON.parse(msg)).reverse();
        } catch (error) {
            console.error('Error getting chat history:', error);
            return [];
        }
    },

    async saveUser(userId, userData) {
        try {
            await pubClient.hset('chat:users', userId, JSON.stringify(userData));
        } catch (error) {
            console.error('Error saving user:', error);
        }
    },

    async removeUser(userId) {
        try {
            await pubClient.hdel('chat:users', userId);
        } catch (error) {
            console.error('Error removing user:', error);
        }
    },

    async isUsernameTaken(username) {
        try {
            const userKeys = await pubClient.hgetall('chat:users');
            for (const userData of Object.values(userKeys)) {
                const user = JSON.parse(userData);
                if (user.username === username) {
                    return true;
                }
            }
            return false;
        } catch (error) {
            console.error('Error checking username:', error);
            return false;
        }
    }
};

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log(`🔗 User connected: ${socket.id}`);

    // Send current user count
    socket.emit('user_count', Object.keys(users).length);

    // Handle username setting
    socket.on('set_username', async (username) => {
        try {
            const trimmedUsername = username.trim();
            
            if (!trimmedUsername || trimmedUsername.length > 20) {
                socket.emit('username_error', 'Invalid username');
                return;
            }

            // Check if username is already taken
            const isTaken = await ChatHandler.isUsernameTaken(trimmedUsername);
            if (isTaken) {
                socket.emit('username_taken');
                return;
            }

            // Set user data
            const userData = {
                id: socket.id,
                username: trimmedUsername,
                joinedAt: new Date().toISOString()
            };

            users[socket.id] = userData;
            userSockets[trimmedUsername] = socket.id;
            
            // Save user to Redis
            await ChatHandler.saveUser(socket.id, userData);

            // Confirm username set
            socket.emit('username_set', userData);

            // Send chat history to new user
            const history = await ChatHandler.getChatHistory();
            socket.emit('chat_history', history);

            // Broadcast user joined
            socket.broadcast.emit('user_joined', {
                username: trimmedUsername,
                userCount: Object.keys(users).length
            });

            // Update user count for all clients
            io.emit('user_count', Object.keys(users).length);

            console.log(`👤 User ${trimmedUsername} joined (${socket.id})`);
        } catch (error) {
            console.error('Error setting username:', error);
            socket.emit('username_error', 'Server error');
        }
    });

    // Handle chat messages
    socket.on('message', async (data) => {
        try {
            const user = users[socket.id];
            if (!user) {
                socket.emit('error', 'Please set username first');
                return;
            }

            const messageData = {
                text: data.text.trim(),
                username: user.username,
                userId: socket.id,
                timestamp: new Date().toISOString()
            };

            // Validate message
            if (!messageData.text || messageData.text.length > 500) {
                socket.emit('error', 'Invalid message');
                return;
            }

            // Save message to Redis
            const savedMessage = await ChatHandler.saveMessage(messageData);
            if (savedMessage) {
                // Broadcast message to all clients
                io.emit('message', savedMessage);
                console.log(`💬 ${user.username}: ${messageData.text}`);
            }
        } catch (error) {
            console.error('Error handling message:', error);
            socket.emit('error', 'Failed to send message');
        }
    });

    // Handle typing indicator (optional feature)
    socket.on('typing', (data) => {
        const user = users[socket.id];
        if (user) {
            socket.broadcast.emit('user_typing', {
                username: user.username,
                isTyping: data.isTyping
            });
        }
    });

    // Handle disconnection
    socket.on('disconnect', async () => {
        try {
            const user = users[socket.id];
            if (user) {
                // Remove user from memory
                delete users[socket.id];
                delete userSockets[user.username];
                
                // Remove user from Redis
                await ChatHandler.removeUser(socket.id);

                // Broadcast user left
                socket.broadcast.emit('user_left', {
                    username: user.username,
                    userCount: Object.keys(users).length
                });

                // Update user count for all clients
                io.emit('user_count', Object.keys(users).length);

                console.log(`👋 User ${user.username} disconnected (${socket.id})`);
            } else {
                console.log(`🔌 Anonymous user disconnected: ${socket.id}`);
            }
        } catch (error) {
            console.error('Error handling disconnect:', error);
        }
    });
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('🛑 SIGTERM received, shutting down gracefully');
    server.close(() => {
        console.log('✅ Server closed');
        pubClient.disconnect();
        subClient.disconnect();
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('🛑 SIGINT received, shutting down gracefully');
    server.close(() => {
        console.log('✅ Server closed');
        pubClient.disconnect();
        subClient.disconnect();
        process.exit(0);
    });
});

// Start server
server.listen(PORT, () => {
    console.log(`🚀 Chat server running on port ${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 Redis connection: ${REDIS_HOST}:${REDIS_PORT}`);
});

// Export for testing
module.exports = { app, server, io };