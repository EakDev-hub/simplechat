class ChatApp {
    constructor() {
        this.socket = null;
        this.username = '';
        this.isUsernameSet = false;
        
        this.initElements();
        this.initSocket();
        this.bindEvents();
    }

    initElements() {
        // Get DOM elements
        this.usernameInput = document.getElementById('username');
        this.setUsernameBtn = document.getElementById('set-username');
        this.messageInput = document.getElementById('message-input');
        this.sendButton = document.getElementById('send-button');
        this.messagesContainer = document.getElementById('messages');
        this.connectionStatus = document.getElementById('connection-status');
        this.userCount = document.getElementById('user-count');
    }

    initSocket() {
        // Connect to Socket.IO server (via nginx proxy)
        this.socket = io({
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
            transports: ['websocket', 'polling']
        });

        // Connection event handlers
        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.updateConnectionStatus(true);
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.updateConnectionStatus(false);
        });

        this.socket.on('connect_error', (error) => {
            console.error('Connection error:', error);
            this.updateConnectionStatus(false);
        });

        // Chat event handlers
        this.socket.on('message', (data) => {
            this.displayMessage(data);
        });

        this.socket.on('user_joined', (data) => {
            this.displaySystemMessage(`${data.username} joined the chat`);
            this.updateUserCount(data.userCount);
        });

        this.socket.on('user_left', (data) => {
            this.displaySystemMessage(`${data.username} left the chat`);
            this.updateUserCount(data.userCount);
        });

        this.socket.on('user_count', (count) => {
            this.updateUserCount(count);
        });

        this.socket.on('username_taken', () => {
            alert('Username is already taken. Please choose another one.');
            this.isUsernameSet = false;
            this.enableUsernameInput();
        });

        this.socket.on('username_set', (data) => {
            this.username = data.username;
            this.isUsernameSet = true;
            this.enableMessageInput();
            this.displaySystemMessage(`Welcome, ${this.username}! You can now start chatting.`);
        });

        // Load chat history
        this.socket.on('chat_history', (messages) => {
            messages.forEach(message => {
                this.displayMessage(message, false); // false = don't animate
            });
        });
    }

    bindEvents() {
        // Username setting
        this.setUsernameBtn.addEventListener('click', () => {
            this.setUsername();
        });

        this.usernameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.setUsername();
            }
        });

        // Message sending
        this.sendButton.addEventListener('click', () => {
            this.sendMessage();
        });

        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage();
            }
        });

        // Auto-focus username input on load
        this.usernameInput.focus();
    }

    setUsername() {
        const username = this.usernameInput.value.trim();
        
        if (!username) {
            alert('Please enter a username');
            return;
        }

        if (username.length > 20) {
            alert('Username must be 20 characters or less');
            return;
        }

        // Send username to server
        this.socket.emit('set_username', username);
        this.disableUsernameInput();
    }

    sendMessage() {
        if (!this.isUsernameSet) {
            alert('Please set your username first');
            return;
        }

        const message = this.messageInput.value.trim();
        
        if (!message) {
            return;
        }

        if (message.length > 500) {
            alert('Message must be 500 characters or less');
            return;
        }

        // Send message to server
        this.socket.emit('message', {
            text: message,
            username: this.username,
            timestamp: new Date().toISOString()
        });

        // Clear input
        this.messageInput.value = '';
        this.messageInput.focus();
    }

    displayMessage(data, animate = true) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${data.username === this.username ? 'own' : 'other'}`;
        
        if (animate) {
            messageDiv.classList.add('new');
        }

        const messageInfo = document.createElement('div');
        messageInfo.className = 'message-info';
        messageInfo.textContent = `${data.username} • ${this.formatTime(data.timestamp)}`;

        const messageText = document.createElement('div');
        messageText.className = 'message-text';
        messageText.textContent = data.text;

        messageDiv.appendChild(messageInfo);
        messageDiv.appendChild(messageText);

        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();

        // Remove animation class after animation completes
        if (animate) {
            setTimeout(() => {
                messageDiv.classList.remove('new');
            }, 300);
        }
    }

    displaySystemMessage(text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'system-message';
        messageDiv.textContent = text;
        
        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
    }

    updateConnectionStatus(isConnected) {
        this.connectionStatus.textContent = isConnected ? 'Connected' : 'Disconnected';
        this.connectionStatus.className = isConnected ? 'connected' : 'disconnected';
        
        // Disable/enable inputs based on connection
        if (!isConnected) {
            this.disableMessageInput();
        } else if (this.isUsernameSet) {
            this.enableMessageInput();
        }
    }

    updateUserCount(count) {
        this.userCount.textContent = `${count} user${count !== 1 ? 's' : ''} online`;
    }

    enableUsernameInput() {
        this.usernameInput.disabled = false;
        this.setUsernameBtn.disabled = false;
        this.usernameInput.focus();
    }

    disableUsernameInput() {
        this.usernameInput.disabled = true;
        this.setUsernameBtn.disabled = true;
    }

    enableMessageInput() {
        this.messageInput.disabled = false;
        this.sendButton.disabled = false;
        this.messageInput.focus();
    }

    disableMessageInput() {
        this.messageInput.disabled = true;
        this.sendButton.disabled = true;
    }

    scrollToBottom() {
        const container = this.messagesContainer.parentElement;
        container.scrollTop = container.scrollHeight;
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        
        if (diffMins < 1) {
            return 'just now';
        } else if (diffMins < 60) {
            return `${diffMins}m ago`;
        } else if (diffMins < 1440) { // 24 hours
            const hours = Math.floor(diffMins / 60);
            return `${hours}h ago`;
        } else {
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
            });
        }
    }
}

// Initialize chat app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new ChatApp();
});

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        // Page became visible, scroll to bottom to show latest messages
        setTimeout(() => {
            const container = document.querySelector('.messages-container');
            if (container) {
                container.scrollTop = container.scrollHeight;
            }
        }, 100);
    }
});