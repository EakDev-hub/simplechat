# Real-time Chat POC with Redis Backplane

A complete proof-of-concept real-time chat application demonstrating horizontal scaling with Socket.IO, Redis backplane, and Docker containerization.

## 🎯 Features

- **Real-time Messaging**: Instant chat across multiple browser instances
- **Redis Backplane**: Horizontal scaling support with message persistence
- **Docker Containerization**: Complete multi-container orchestration
- **User Management**: Username validation and online user tracking
- **Chat History**: Persistent message history stored in Redis
- **Responsive Design**: Mobile-friendly chat interface
- **Health Monitoring**: Built-in health checks for all services
- **Development Support**: Hot reload and development overrides

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │     Redis       │
│   (nginx:80)    │◄──►│ (Node.js:3000)  │◄──►│   (6379)        │
│                 │    │                 │    │                 │
│ • HTML/CSS/JS   │    │ • Express       │    │ • Pub/Sub       │
│ • Socket.IO     │    │ • Socket.IO     │    │ • Message Store │
│ • Proxy Config  │    │ • Redis Adapter │    │ • User Sessions │
└─────────────────┘    └─────────────────┘    └─────────────────┘
        │                        │                        │
        └────────────────────────┼────────────────────────┘
                              Docker Network
                             (chat-network)
```

## 🚀 Quick Start

### Using Startup Script (Recommended)
```bash
# Make scripts executable and start
chmod +x start.sh stop.sh
./start.sh
```

### Manual Docker Compose
```bash
# Start all services
docker-compose up --build -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Access Points
- **Chat Application**: http://localhost:8080
- **Backend API**: http://localhost:3000/api/status
- **Health Checks**:
  - Frontend: http://localhost:8080/health
  - Backend: http://localhost:3000/health
- **Redis**: localhost:6379

## 📁 Project Structure

```
socket-chat-poc/
├── frontend/                  # Frontend files
│   ├── index.html            # Main chat interface
│   ├── style.css             # Responsive styling
│   ├── app.js                # Socket.IO client logic
│   ├── nginx.conf            # Nginx proxy configuration
│   ├── Dockerfile            # Frontend container config
│   └── .dockerignore         # Docker ignore rules
├── backend/                   # Backend files
│   ├── server.js             # Express + Socket.IO server
│   ├── package.json          # Node.js dependencies
│   ├── Dockerfile            # Backend container config
│   └── .dockerignore         # Docker ignore rules
├── docker-compose.yml        # Production orchestration
├── docker-compose.override.yml # Development overrides
├── redis.conf                # Redis configuration
├── .env                      # Environment variables
├── start.sh                  # Startup script
├── stop.sh                   # Stop script
└── README.md                 # This file
```

## 🔧 Configuration

### Environment Variables (.env)
```bash
NODE_ENV=production
BACKEND_PORT=3000
FRONTEND_PORT=8080
REDIS_HOST=redis
REDIS_PORT=6379
MAX_MESSAGE_LENGTH=500
MAX_USERNAME_LENGTH=20
CHAT_HISTORY_LIMIT=100
```

### Redis Configuration
- **Persistence**: AOF + RDB snapshots
- **Memory Limit**: 256MB with LRU eviction
- **Pub/Sub**: Enabled for real-time scaling
- **Data**: Persistent volume mounting

## 🔄 Scaling

### Horizontal Backend Scaling
```bash
# Start additional backend instance
docker-compose --profile scale up backend-2

# Scale to multiple instances
docker-compose up --scale backend=3
```

### Load Balancing
The nginx frontend automatically proxies Socket.IO connections to backend instances via Docker's built-in load balancing.

## 💬 Chat Features

### Real-time Messaging
- Instant message delivery across all connected clients
- Message persistence in Redis (last 100 messages)
- User typing indicators (optional)
- Connection status monitoring

### User Management
- Username validation and conflict prevention
- Online user count tracking
- Join/leave notifications
- Session management with Redis

### Message Features
- Text length validation (500 chars max)
- Timestamp display with relative formatting
- Message history on connection
- Automatic scroll to latest messages

## 🛠️ Development

### Development Mode
```bash
# Start with development overrides
docker-compose -f docker-compose.yml -f docker-compose.override.yml up

# Or simply (override is auto-detected)
docker-compose up
```

### Development Features
- Hot reload for backend (nodemon)
- Volume mounting for live editing
- Debug logging enabled
- Redis port exposed for debugging

### Testing the Chat
1. Start the application: `./start.sh`
2. Open multiple browser tabs to http://localhost:8080
3. Set different usernames in each tab
4. Send messages and verify real-time delivery
5. Test persistence by refreshing and checking message history

## 📊 Monitoring

### Service Health
```bash
# Check all service status
docker-compose ps

# View logs
docker-compose logs -f [service_name]

# Monitor resource usage
docker stats
```

### Redis Monitoring
```bash
# Connect to Redis CLI
docker-compose exec redis redis-cli

# Monitor Redis operations
docker-compose exec redis redis-cli monitor

# Check chat data
docker-compose exec redis redis-cli lrange chat:messages 0 -1
```

## 🔒 Security Features

- **Nginx Security Headers**: XSS protection, content type validation
- **CORS Configuration**: Restricted origin access
- **Input Validation**: Message and username length limits
- **Non-root Container**: Backend runs as non-root user
- **Network Isolation**: Services communicate via private Docker network

## 🚨 Troubleshooting

### Common Issues

**Services not starting:**
```bash
# Check Docker status
docker info

# Rebuild containers
docker-compose build --no-cache
docker-compose up
```

**Port conflicts:**
```bash
# Check port usage
lsof -i :8080
lsof -i :3000
lsof -i :6379

# Modify ports in docker-compose.yml if needed
```

**Redis connection issues:**
```bash
# Check Redis health
docker-compose exec redis redis-cli ping

# Restart Redis
docker-compose restart redis
```

**Frontend not loading:**
```bash
# Check nginx logs
docker-compose logs frontend

# Verify nginx config
docker-compose exec frontend nginx -t
```

### Reset Everything
```bash
# Stop and remove all data
./stop.sh
# Choose 'y' when prompted to remove data

# Or manually
docker-compose down -v --rmi all
docker system prune
```

## 🧪 Testing Scaling

1. Start the basic setup: `./start.sh`
2. Scale backend: `docker-compose up --scale backend=2 -d`
3. Open multiple browser tabs and chat across them
4. Messages should be delivered to all clients regardless of which backend instance handles the connection

## 📝 API Endpoints

### Backend API
- `GET /health` - Health check
- `GET /api/status` - Service status and connected users
- `WebSocket /socket.io/` - Socket.IO connections

### Frontend Routes
- `GET /` - Chat application
- `GET /health` - Frontend health check
- `Proxy /socket.io/*` - WebSocket proxy to backend
- `Proxy /api/*` - API proxy to backend

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit pull request

## 📄 License

MIT License - feel free to use this POC for learning and development purposes.