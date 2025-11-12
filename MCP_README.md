# Coolify MCP Server

A robust Model Context Protocol (MCP) server for seamless Coolify deployments, with a focus on Node.js + PostgreSQL applications.

## Features

- **Easy Configuration**: Set Coolify URL and API key once, use everywhere
- **Robust Error Handling**: Automatic retries with exponential backoff
- **Health Monitoring**: Built-in health checks and status polling
- **Fallback Logic**: Smart defaults for servers and destinations
- **Full Stack Deployment**: One-command deployment of Node.js + PostgreSQL stacks
- **Comprehensive Tools**: 12 tools covering all deployment needs

## Installation

```bash
npm install
npm run build
```

## Quick Start

### 1. Configure Coolify

First, configure your Coolify instance:

```bash
# Option 1: Using environment variables (recommended for CI/CD)
export COOLIFY_URL="https://coolify.example.com"
export COOLIFY_API_KEY="your-api-key-here"

# Option 2: Using the configure tool (interactive)
# The MCP server will prompt you or use the configure_coolify tool
```

### 2. Deploy a Node.js + PostgreSQL Stack

The easiest way to deploy is using the high-level orchestration tool:

```javascript
// Example usage with Claude or another MCP client
use_mcp_tool("deploy_node_postgres_stack", {
  projectName: "my-awesome-app",
  projectDescription: "My awesome Node.js application",

  // Database configuration
  databaseName: "myapp-db",
  databaseUser: "postgres",
  databasePassword: "secure-password-here",
  databaseDb: "myapp",

  // Service configuration
  serviceName: "myapp-service",
  serviceDescription: "My app service",
  dockerComposeContent: `
version: '3.8'
services:
  backend:
    image: node:18-alpine
    environment:
      - DATABASE_URL=\${DATABASE_URL}
    ports:
      - "3000:3000"
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
  `,

  // Optional: specific server/destination
  // serverUuid: "your-server-uuid",
  // destinationUuid: "your-destination-uuid",

  // Deployment options
  waitForHealthy: true,
  timeoutSeconds: 600
});
```

## Available Tools

### Configuration

#### `configure_coolify`
Configure Coolify instance URL and API key.

**Parameters:**
- `url` (string, required): Coolify instance URL
- `apiKey` (string, required): Coolify API key

### Discovery

#### `list_servers`
List all available servers in your Coolify instance.

#### `list_projects`
List all projects in your Coolify instance.

#### `list_services`
List all Docker Compose services in your Coolify instance.

### Project Management

#### `create_project`
Create a new project or get an existing one by name.

**Parameters:**
- `name` (string, required): Project name
- `description` (string, optional): Project description

### Database Management

#### `create_postgres_database`
Create a PostgreSQL database instance.

**Parameters:**
- `projectName` (string, required): Project name or UUID
- `databaseName` (string, required): Database name
- `databaseUser` (string, required): Database user
- `databasePassword` (string, required): Database password
- `databaseDb` (string, required): Database name (postgres_db)
- `serverUuid` (string, optional): Server UUID (defaults to first available)
- `destinationUuid` (string, optional): Destination UUID (defaults to first available)
- `environmentName` (string, optional): Environment name (default: production)
- `image` (string, optional): PostgreSQL Docker image (default: postgres:15-alpine)
- `instantDeploy` (boolean, optional): Deploy immediately (default: true)

### Service Management

#### `create_docker_compose_service`
Create a Docker Compose service.

**Parameters:**
- `projectName` (string, required): Project name or UUID
- `serviceName` (string, required): Service name
- `dockerComposeContent` (string, required): Docker Compose YAML content
- `serviceDescription` (string, optional): Service description
- `serverUuid` (string, optional): Server UUID
- `destinationUuid` (string, optional): Destination UUID
- `environmentName` (string, optional): Environment name (default: production)
- `instantDeploy` (boolean, optional): Deploy immediately (default: false)

#### `start_service`
Start a Docker Compose service.

**Parameters:**
- `serviceUuid` (string, required): Service UUID

#### `restart_service`
Restart a Docker Compose service.

**Parameters:**
- `serviceUuid` (string, required): Service UUID

#### `get_service_status`
Get the status of a service including all applications and databases.

**Parameters:**
- `serviceUuid` (string, required): Service UUID
- `waitForHealthy` (boolean, optional): Wait for service to become healthy (default: false)
- `timeoutSeconds` (number, optional): Timeout in seconds when waiting (default: 300)

### High-Level Orchestration

#### `deploy_node_postgres_stack`
Deploy a complete Node.js + PostgreSQL stack with one command.

This tool orchestrates:
1. Project creation/retrieval
2. PostgreSQL database setup
3. Docker Compose service creation
4. Service deployment
5. Health monitoring

**Parameters:**
- `projectName` (string, required): Project name
- `databaseName` (string, required): Database name
- `databasePassword` (string, required): Database password
- `databaseDb` (string, required): Database name (postgres_db)
- `serviceName` (string, required): Service name
- `dockerComposeContent` (string, required): Docker Compose YAML content
- `projectDescription` (string, optional): Project description
- `databaseUser` (string, optional): Database user (default: postgres)
- `serviceDescription` (string, optional): Service description
- `serverUuid` (string, optional): Server UUID (defaults to first available)
- `destinationUuid` (string, optional): Destination UUID (defaults to first available)
- `environmentName` (string, optional): Environment name (default: production)
- `waitForHealthy` (boolean, optional): Wait for services to become healthy (default: true)
- `timeoutSeconds` (number, optional): Timeout in seconds (default: 600)

## Best Practices

### 1. Health Checks
Always include health checks in your docker-compose.yml:

```yaml
healthcheck:
  test: ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 30s
```

### 2. Listen on 0.0.0.0
Make sure your Node.js app listens on `0.0.0.0`, not `localhost`:

```javascript
app.listen(3000, '0.0.0.0', () => {
  console.log('Server running on port 3000');
});
```

### 3. Database Connection
Use the database UUID as the hostname:

```javascript
const DATABASE_URL = `postgresql://${user}:${password}@${dbUuid}:5432/${database}`;
```

The MCP server provides the `internal_db_url` in the format: `postgresql://user:password@{db_uuid}:5432/database`

### 4. Environment Variables
Configure environment variables before the first deployment. The Coolify API may not support runtime updates for Docker Compose services.

### 5. Memory Management
For Node.js applications, consider adding memory limits:

```dockerfile
ENV NODE_OPTIONS=--max_old_space_size=2048
```

## Error Handling & Fallbacks

The MCP server includes comprehensive error handling:

- **Automatic Retries**: Failed requests are retried up to 4 times with exponential backoff (2s, 4s, 8s, 16s)
- **Network Errors**: Automatically retried
- **Server Errors (5xx)**: Automatically retried
- **Validation Errors**: Clear error messages with details
- **Smart Defaults**: Automatically selects first available server/destination if not specified
- **Health Monitoring**: Continuously monitors service health during deployment
- **Timeout Protection**: Configurable timeouts prevent infinite waiting

## Troubleshooting

### Connection Issues

**Problem**: Cannot connect to Coolify instance

**Solutions**:
1. Verify URL is correct and includes protocol (https://)
2. Ensure API key is valid
3. Check network connectivity
4. Verify Coolify instance is accessible

### 502 Bad Gateway

**Problem**: Service shows 502 error after deployment

**Solutions**:
1. Ensure app listens on `0.0.0.0`, not `localhost`
2. Verify port configuration matches Docker Compose
3. Check health check endpoint is responding

### Service Exited:Unhealthy

**Problem**: Service shows "exited:unhealthy" status

**Solutions**:
1. Check container logs in Coolify UI
2. Verify environment variables are set correctly
3. Check Dockerfile build context paths
4. Ensure dependencies are installed

### Database Connection Failures

**Problem**: Cannot connect to PostgreSQL database

**Solutions**:
1. Use database UUID as hostname, not service name
2. Verify database is running and healthy
3. Check internal network connectivity
4. Validate connection string format

### Memory Issues

**Problem**: "JavaScript heap out of memory" error

**Solutions**:
1. Add `NODE_OPTIONS=--max_old_space_size=2048` to Dockerfile
2. Increase server memory allocation
3. Enable swap space on server
4. Optimize build process with multi-stage builds

## Configuration File

The MCP server stores configuration in `~/.coolify-mcp/config.json`:

```json
{
  "url": "https://coolify.example.com",
  "apiKey": "your-api-key"
}
```

You can also use environment variables:
- `COOLIFY_URL`
- `COOLIFY_API_KEY`

Environment variables take precedence over the config file.

## Docker Compose Examples

### Basic Node.js + PostgreSQL

```yaml
version: '3.8'
services:
  backend:
    build: .
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - NODE_ENV=production
    ports:
      - "3000:3000"
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
```

### Full Stack with Frontend

```yaml
version: '3.8'
services:
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "80:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://backend:3000
    depends_on:
      - backend
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - NODE_ENV=production
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
```

## Development

### Build

```bash
npm run build
```

### Watch Mode

```bash
npm run dev
```

### Running Locally

```bash
npm start
```

## License

MIT

## Support

For issues and questions:
1. Check the troubleshooting section above
2. Review the Coolify documentation at https://coolify.io/docs
3. Check the existing deployment documentation in this repository

## Credits

Built with:
- [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/sdk)
- [axios](https://github.com/axios/axios) with [axios-retry](https://github.com/softonic/axios-retry)
- [zod](https://github.com/colinhacks/zod) for schema validation

Based on the comprehensive Coolify deployment guide in this repository.
