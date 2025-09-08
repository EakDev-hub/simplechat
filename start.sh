#!/bin/bash

# Real-time Chat POC - Startup Script
# This script starts the entire chat application stack

set -e

echo "🚀 Starting Real-time Chat POC..."
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker first."
    exit 1
fi

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null; then
    print_error "docker-compose is not installed or not in PATH."
    exit 1
fi

# Stop any existing containers
print_status "Stopping any existing containers..."
docker-compose down --remove-orphans

# Build and start the services
print_status "Building and starting services..."
docker-compose up --build -d

# Wait for services to be healthy
print_status "Waiting for services to be ready..."

# Check Redis health
print_status "Checking Redis health..."
timeout 60 bash -c 'until docker-compose exec redis redis-cli ping > /dev/null 2>&1; do sleep 2; done'
if [ $? -eq 0 ]; then
    print_success "Redis is ready"
else
    print_error "Redis failed to start"
    exit 1
fi

# Check Backend health
print_status "Checking Backend health..."
timeout 60 bash -c 'until curl -f http://localhost:3000/health > /dev/null 2>&1; do sleep 2; done'
if [ $? -eq 0 ]; then
    print_success "Backend is ready"
else
    print_error "Backend failed to start"
    exit 1
fi

# Check Frontend health
print_status "Checking Frontend health..."
timeout 60 bash -c 'until curl -f http://localhost:8080/health > /dev/null 2>&1; do sleep 2; done'
if [ $? -eq 0 ]; then
    print_success "Frontend is ready"
else
    print_error "Frontend failed to start"
    exit 1
fi

echo ""
print_success "All services are running!"
echo "=================================="
echo ""
echo "📱 Frontend: http://localhost:8080"
echo "🔧 Backend API: http://localhost:3000"
echo "🗄️  Redis: localhost:6379"
echo ""
echo "🔍 View logs with: docker-compose logs -f"
echo "🛑 Stop services with: docker-compose down"
echo "📊 Service status: docker-compose ps"
echo ""

# Optional: Open browser
if command -v open &> /dev/null; then
    read -p "Open browser to http://localhost:8080? (y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        open http://localhost:8080
    fi
elif command -v xdg-open &> /dev/null; then
    read -p "Open browser to http://localhost:8080? (y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        xdg-open http://localhost:8080
    fi
fi

print_success "Startup complete! 🎉"