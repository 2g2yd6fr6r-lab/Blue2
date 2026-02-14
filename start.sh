#!/bin/bash

# Project Blue - Startup Script
cd "$(dirname "$0")"

echo "Starting Project Blue..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "Docker is not running. Please start Docker Desktop and try again."
    exit 1
fi

# Start or create PostgreSQL container
if docker ps --format '{{.Names}}' | grep -q "^portfolio-postgres$"; then
    echo "Database already running."
elif docker ps -a --format '{{.Names}}' | grep -q "^portfolio-postgres$"; then
    echo "Starting existing database container..."
    docker start portfolio-postgres
else
    echo "Creating new database container..."
    docker run -d --name portfolio-postgres -e POSTGRES_PASSWORD=postgres -p 5433:5432 postgres
fi

# Wait for database to be ready
echo "Waiting for database..."
sleep 2

# Run migrations
echo "Syncing database schema..."
npx prisma db push --skip-generate

# Start the dev server
echo "Starting Next.js dev server..."
echo "Open http://localhost:3000 in your browser"
echo ""
npm run dev
