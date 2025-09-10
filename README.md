# Coolify Deploy MCP Server

A Model Context Protocol (MCP) server that enables Claude and other AI assistants to deploy applications to Coolify through its API.

## Features

This MCP server provides comprehensive Coolify deployment capabilities:

### Core Tools
- **Project Management**: Create and manage Coolify projects
- **Database Provisioning**: Create PostgreSQL database instances
- **Service Deployment**: Deploy Docker Compose services
- **Service Management**: Start, stop, restart, and monitor services
- **Full-Stack Deployment**: One-command deployment of complete Node.js + PostgreSQL applications

### Key Capabilities
- Automated project creation and configuration
- PostgreSQL database provisioning with connection URL extraction
- Docker Compose service deployment with base64 encoding
- Service lifecycle management (start/stop/restart)
- Comprehensive error handling and validation
- Full-stack deployment workflow following Coolify best practices

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the TypeScript code:
   ```bash
   npm run build
   ```

## Configuration

Set the following environment variables:

```bash
export COOLIFY_URL="https://your-coolify-instance.com"
export COOLIFY_API_TOKEN="your-api-token"
```

You can get your Coolify API token from your Coolify instance's API settings.

## Usage with Claude Desktop

1. Build the server:
   ```bash
   npm run build
   ```

2. Add the server to your Claude Desktop configuration file (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

   ```json
   {
     "mcpServers": {
       "coolify-deploy": {
         "command": "node",
         "args": ["/absolute/path/to/coolify-deploy-mcp-server/dist/index.js"],
         "env": {
           "COOLIFY_URL": "https://your-coolify-instance.com",
           "COOLIFY_API_TOKEN": "your-api-token"
         }
       }
     }
   }
   ```

3. Restart Claude Desktop

4. You can now use Claude to deploy applications to Coolify! Try prompts like:
   - "Deploy a Node.js application with PostgreSQL to Coolify"
   - "Create a new Coolify project for my web app"
   - "List all my Coolify services and their status"

## Available Tools

### Basic Operations
- `create_project` - Create a new Coolify project
- `list_projects` - List all projects
- `get_project` - Get project details

### Database Management
- `create_database` - Create a PostgreSQL database instance

### Service Management
- `create_service` - Deploy a Docker Compose service
- `list_services` - List all services
- `get_service` - Get service details
- `start_service` - Start a service
- `restart_service` - Restart a service
- `stop_service` - Stop a service

### Full-Stack Deployment
- `deploy_full_stack` - Complete deployment workflow (project → database → service → start)

## Example Usage

### Deploy a Complete Application
```
Claude, I want to deploy a Node.js application with PostgreSQL. Here's my docker-compose.yml:

[paste your docker-compose.yml content]

Please use the deploy_full_stack tool with:
- Project name: "my-webapp"
- Database name: "webapp_db"
- Database user: "webapp_user"
- Database password: "secure_password_123"
- Service name: "webapp-service"
```

### Check Service Status
```
Claude, please check the status of my Coolify services and let me know which ones are running.
```

### Restart a Service
```
Claude, my webapp service (UUID: abc123) needs to be restarted. Please restart it.
```

## API Reference

This MCP server implements the Coolify API endpoints documented in the included `coolify-deploy-claude.md` file. Key features include:

- **Project Creation**: Creates projects to organize your deployments
- **Database Provisioning**: Automated PostgreSQL setup with connection URLs
- **Service Deployment**: Docker Compose service deployment with base64 encoding
- **Service Management**: Complete lifecycle management of deployed services
- **Error Handling**: Comprehensive error handling with detailed error messages

## Security Considerations

- Store your Coolify API token securely
- Use environment variables for sensitive configuration
- Ensure your Coolify instance is properly secured
- Review all deployments before executing them in production
- Monitor deployment logs for any security issues

## Development

To contribute or modify this server:

1. Clone the repository
2. Install dependencies: `npm install`
3. Make your changes in `src/index.ts`
4. Build: `npm run build`
5. Test with: `npm start`

## Troubleshooting

### Common Issues

1. **Authentication Error**: Ensure `COOLIFY_URL` and `COOLIFY_API_TOKEN` are correctly set
2. **Connection Failed**: Verify your Coolify instance is accessible and the URL is correct
3. **Base64 Encoding Issues**: The server automatically handles Docker Compose content encoding
4. **Service Start Failures**: Check Coolify logs for detailed error information

### Debug Mode

To enable debug logging, set:
```bash
export DEBUG=coolify-mcp:*
```

## License

MIT License - see the code comments for details.

## Related Resources

- [Coolify Documentation](https://coolify.io/docs)
- [Model Context Protocol Specification](https://modelcontextprotocol.io)
- [Claude Desktop Documentation](https://claude.ai/docs)

This MCP server bridges the gap between AI assistants and infrastructure deployment, making it easier to manage your applications through natural language interaction with Claude.