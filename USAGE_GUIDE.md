# Coolify MCP Server - Complete Usage Guide

This guide shows you how to use the Coolify MCP Server for deploying Node.js + PostgreSQL applications to Coolify with ease.

## Prerequisites

1. A running Coolify instance
2. Coolify API key (generate in Coolify UI under Security > API Tokens)
3. At least one server configured in Coolify
4. Node.js 18+ installed

## Installation

```bash
# Install dependencies
npm install

# Build the MCP server
npm run build
```

## Configuration

### Option 1: Environment Variables (Recommended for CI/CD)

```bash
export COOLIFY_URL="https://coolify.example.com"
export COOLIFY_API_KEY="your-api-key-here"
```

### Option 2: Configuration File

Create `~/.coolify-mcp/config.json`:

```json
{
  "url": "https://coolify.example.com",
  "apiKey": "your-api-key-here"
}
```

### Option 3: Using the MCP Tool

When using with Claude or another MCP client, use the `configure_coolify` tool:

```javascript
{
  "tool": "configure_coolify",
  "arguments": {
    "url": "https://coolify.example.com",
    "apiKey": "your-api-key-here"
  }
}
```

## Usage Scenarios

### Scenario 1: Deploy a Simple Node.js API with PostgreSQL

**Step 1**: Prepare your project

Create a `docker-compose.yml`:

```yaml
version: '3.8'
services:
  api:
    build: .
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

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "index.js"]
```

**Step 2**: Deploy using the MCP server

```javascript
// Using the high-level orchestration tool
deploy_node_postgres_stack({
  projectName: "my-api",
  projectDescription: "My API project",

  databaseName: "api-db",
  databaseUser: "postgres",
  databasePassword: "secure-password-123",
  databaseDb: "api_production",

  serviceName: "api-service",
  dockerComposeContent: `<contents of docker-compose.yml>`,

  waitForHealthy: true,
  timeoutSeconds: 600
})
```

### Scenario 2: Deploy a Full Stack Application

**Step 1**: Prepare your multi-service docker-compose.yml

```yaml
version: '3.8'
services:
  frontend:
    build: ./frontend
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
    build: ./backend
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

**Step 2**: Deploy

```javascript
deploy_node_postgres_stack({
  projectName: "fullstack-app",

  databaseName: "app-db",
  databasePassword: "secure-password-123",
  databaseDb: "app_production",

  serviceName: "fullstack-service",
  dockerComposeContent: `<contents of docker-compose.yml>`,

  waitForHealthy: true,
  timeoutSeconds: 900  // 15 minutes for multi-service deployments
})
```

### Scenario 3: Step-by-Step Manual Deployment

For more control, you can use individual tools:

**Step 1**: List available servers

```javascript
list_servers()
```

**Step 2**: Create a project

```javascript
create_project({
  name: "my-project",
  description: "My awesome project"
})
```

**Step 3**: Create PostgreSQL database

```javascript
create_postgres_database({
  projectName: "my-project",
  databaseName: "my-db",
  databaseUser: "postgres",
  databasePassword: "secure-password-123",
  databaseDb: "myapp",
  instantDeploy: true
})
// Note the database UUID and internal_db_url from the response
```

**Step 4**: Create Docker Compose service

```javascript
create_docker_compose_service({
  projectName: "my-project",
  serviceName: "my-service",
  dockerComposeContent: `<your compose content>`,
  instantDeploy: false
})
// Note the service UUID from the response
```

**Step 5**: Start the service

```javascript
start_service({
  serviceUuid: "service-uuid-from-step-4"
})
```

**Step 6**: Monitor deployment

```javascript
get_service_status({
  serviceUuid: "service-uuid-from-step-4",
  waitForHealthy: true,
  timeoutSeconds: 300
})
```

## Using with Claude Desktop

Add this to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "coolify": {
      "command": "node",
      "args": [
        "/path/to/Coolify-Node-Postgres-Deploy/dist/index.js"
      ],
      "env": {
        "COOLIFY_URL": "https://coolify.example.com",
        "COOLIFY_API_KEY": "your-api-key"
      }
    }
  }
}
```

Then in Claude Desktop, you can simply say:

> "Deploy my Node.js app with PostgreSQL to Coolify. Use the project name 'my-app', database password 'secure123', and here's my docker-compose.yml: [paste content]"

Claude will automatically use the MCP tools to handle the deployment!

## Common Workflows

### Workflow 1: First-Time Setup

1. Configure Coolify credentials
2. List servers to see what's available
3. List projects to see existing projects
4. Deploy using `deploy_node_postgres_stack`

### Workflow 2: Deploying to Existing Project

1. List projects to find your project
2. Create database (if needed)
3. Create service with `create_docker_compose_service`
4. Start service and monitor status

### Workflow 3: Updating a Deployment

1. List services to find your service UUID
2. Get current status with `get_service_status`
3. Restart service with `restart_service`
4. Monitor with `get_service_status` + `waitForHealthy: true`

## Environment Variable Management

The MCP server automatically handles environment variables:

1. **DATABASE_URL**: Provided automatically when you use `deploy_node_postgres_stack`
2. **Custom Variables**: Add them to your docker-compose.yml:

```yaml
environment:
  - DATABASE_URL=${DATABASE_URL}
  - JWT_SECRET=${JWT_SECRET}
  - API_KEY=${API_KEY}
```

Then configure them in the Coolify UI before starting the service, or include them in your compose file.

## Health Checks

Health checks are **critical** for Coolify to know when your app is ready:

### Node.js/Express Health Endpoint

```javascript
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
```

### Docker Compose Health Check

```yaml
healthcheck:
  test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/health"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 30s
```

### Database Health Check

For PostgreSQL health checks in compose:

```yaml
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U postgres"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 30s
```

## Troubleshooting

### Issue: "Coolify not configured"

**Solution**: Use `configure_coolify` tool or set environment variables

### Issue: "No servers available"

**Solution**: Add a server in your Coolify UI first

### Issue: Service stuck in "building" status

**Solution**:
1. Check Coolify UI logs for build errors
2. Verify Dockerfile is correct
3. Ensure build context paths are correct

### Issue: Database connection fails

**Solution**:
1. Use the `internal_db_url` provided by Coolify
2. Format: `postgresql://user:password@{db_uuid}:5432/database`
3. Use database UUID as hostname, not service name

### Issue: 502 Bad Gateway

**Solution**:
1. Ensure app listens on `0.0.0.0`:
   ```javascript
   app.listen(3000, '0.0.0.0')
   ```
2. Verify port matches docker-compose port mapping
3. Check health endpoint is responding

## Advanced Usage

### Custom Server/Destination

By default, the MCP server uses the first available server and destination. To use specific ones:

```javascript
deploy_node_postgres_stack({
  // ... other params
  serverUuid: "specific-server-uuid",
  destinationUuid: "specific-destination-uuid"
})
```

### Different Environments

```javascript
deploy_node_postgres_stack({
  // ... other params
  environmentName: "staging"  // or "development", "production"
})
```

### Skip Health Waiting

For debugging or manual monitoring:

```javascript
deploy_node_postgres_stack({
  // ... other params
  waitForHealthy: false
})
```

Then manually check status:

```javascript
get_service_status({
  serviceUuid: "your-service-uuid"
})
```

## Best Practices

1. **Always include health checks** in your docker-compose.yml
2. **Use environment variables** for sensitive data
3. **Listen on 0.0.0.0** in containerized apps
4. **Set reasonable timeouts** (600s for complex multi-service apps)
5. **Monitor deployments** using `waitForHealthy: true`
6. **Use descriptive names** for projects and services
7. **Keep compose files simple** - let Coolify handle networking
8. **Test locally first** with `docker-compose up`

## Examples Repository

Check the `examples/` directory for:
- `docker-compose-basic.yml` - Simple Node.js app
- `docker-compose-fullstack.yml` - Frontend + Backend
- `Dockerfile.node` - Optimized Node.js Dockerfile
- `coolify-config.example.json` - Configuration template

## Getting Help

1. Check this guide for common workflows
2. Review troubleshooting section
3. Check MCP_README.md for tool reference
4. Review existing deployment documentation in repository
5. Check Coolify documentation: https://coolify.io/docs

## Summary

The Coolify MCP Server makes it incredibly easy to deploy Node.js + PostgreSQL applications:

1. **Configure once** with URL and API key
2. **Deploy with one command** using `deploy_node_postgres_stack`
3. **Automatic health monitoring** ensures successful deployment
4. **Robust error handling** with retries and fallbacks
5. **Smart defaults** for quick deployments

Happy deploying!
