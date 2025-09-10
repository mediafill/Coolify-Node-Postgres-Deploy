#!/bin/bash

# Coolify Deploy MCP Server Setup Script
# This script helps you configure and test the Coolify MCP server

set -e

echo "🚀 Coolify Deploy MCP Server Setup"
echo "=================================="

# Check if required dependencies are installed
echo "📋 Checking dependencies..."

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node --version)"
    exit 1
fi

echo "✅ Node.js $(node --version) found"

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
else
    echo "✅ Dependencies already installed"
fi

# Build the project
echo "🔨 Building TypeScript..."
npm run build

# Check if build was successful
if [ ! -f "dist/index.js" ]; then
    echo "❌ Build failed. dist/index.js not found."
    exit 1
fi

echo "✅ Build successful"

# Check environment variables
echo "🔧 Checking environment configuration..."

if [ -z "$COOLIFY_URL" ]; then
    echo "⚠️  COOLIFY_URL environment variable not set"
    echo "   You'll need to set this before using the server"
else
    echo "✅ COOLIFY_URL: $COOLIFY_URL"
fi

if [ -z "$COOLIFY_API_TOKEN" ]; then
    echo "⚠️  COOLIFY_API_TOKEN environment variable not set"
    echo "   You'll need to set this before using the server"
else
    echo "✅ COOLIFY_API_TOKEN: [HIDDEN]"
fi

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Set your environment variables:"
echo "   export COOLIFY_URL=\"https://your-coolify-instance.com\""
echo "   export COOLIFY_API_TOKEN=\"your-api-token\""
echo ""
echo "2. Add to Claude Desktop config (~/.config/Claude/claude_desktop_config.json):"
echo "   {"
echo "     \"mcpServers\": {"
echo "       \"coolify-deploy\": {"
echo "         \"command\": \"node\","
echo "         \"args\": [\"$(pwd)/dist/index.js\"],"
echo "         \"env\": {"
echo "           \"COOLIFY_URL\": \"https://your-coolify-instance.com\","
echo "           \"COOLIFY_API_TOKEN\": \"your-api-token\""
echo "         }"
echo "       }"
echo "     }"
echo "   }"
echo ""
echo "3. Restart Claude Desktop"
echo ""
echo "🔧 To test the server manually:"
echo "   npm start"
echo ""
echo "📚 For more information, see README.md"