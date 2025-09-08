#!/bin/bash

# Real-time Chat POC - Stop Script
# This script stops the entire chat application stack

set -e

echo "🛑 Stopping Real-time Chat POC..."
echo "================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Stop and remove containers
print_status "Stopping all services..."
docker-compose down --remove-orphans

# Optional: Remove volumes (ask user)
read -p "Remove persistent data (Redis data)? This will delete all chat history! (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    print_warning "Removing volumes and data..."
    docker-compose down -v
    print_warning "All chat data has been deleted!"
fi

# Optional: Remove images
read -p "Remove built Docker images? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    print_status "Removing Docker images..."
    docker-compose down --rmi all
fi

print_success "All services stopped! 🏁"