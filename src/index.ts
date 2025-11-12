#!/usr/bin/env node

/**
 * Coolify MCP Server
 * Model Context Protocol server for robust Coolify deployments
 * Focus: Node.js + PostgreSQL applications
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import {
  configureCoolifySchema,
  configureCoolify,
  listServersSchema,
  listServers,
  listProjectsSchema,
  listProjects,
  createProjectSchema,
  createProject,
  createPostgresDatabaseSchema,
  createPostgresDatabase,
  createDockerComposeServiceSchema,
  createDockerComposeService,
  startServiceSchema,
  startService,
  restartServiceSchema,
  restartService,
  getServiceStatusSchema,
  getServiceStatus,
  listServicesSchema,
  listServices,
  deployNodePostgresStackSchema,
  deployNodePostgresStack,
} from './tools.js';

// Create MCP server
const server = new Server(
  {
    name: 'coolify-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register tool handlers
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'configure_coolify',
        description:
          'Configure Coolify instance URL and API key. This must be done before using any other tools. You can also set COOLIFY_URL and COOLIFY_API_KEY environment variables.',
        inputSchema: {
          type: 'object',
          properties: {
            url: {
              type: 'string',
              description: 'Coolify instance URL (e.g., https://coolify.example.com)',
            },
            apiKey: {
              type: 'string',
              description: 'Coolify API key',
            },
          },
          required: ['url', 'apiKey'],
        },
      },
      {
        name: 'list_servers',
        description:
          'List all available servers in your Coolify instance. Servers are required for deployments.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'list_projects',
        description:
          'List all projects in your Coolify instance. Projects organize your applications and databases.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'create_project',
        description:
          'Create a new project or get an existing one by name. Projects organize related services and databases.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Project name',
            },
            description: {
              type: 'string',
              description: 'Project description (optional)',
            },
          },
          required: ['name'],
        },
      },
      {
        name: 'create_postgres_database',
        description:
          'Create a PostgreSQL database instance. The database will be deployed immediately by default.',
        inputSchema: {
          type: 'object',
          properties: {
            projectName: {
              type: 'string',
              description: 'Project name or UUID',
            },
            serverUuid: {
              type: 'string',
              description: 'Server UUID (optional, defaults to first available)',
            },
            destinationUuid: {
              type: 'string',
              description: 'Destination UUID (optional, defaults to first available)',
            },
            databaseName: {
              type: 'string',
              description: 'Database name',
            },
            databaseUser: {
              type: 'string',
              description: 'Database user',
            },
            databasePassword: {
              type: 'string',
              description: 'Database password',
            },
            databaseDb: {
              type: 'string',
              description: 'Database name (postgres_db)',
            },
            environmentName: {
              type: 'string',
              description: 'Environment name (default: production)',
            },
            image: {
              type: 'string',
              description: 'PostgreSQL Docker image (default: postgres:15-alpine)',
            },
            instantDeploy: {
              type: 'boolean',
              description: 'Deploy immediately (default: true)',
            },
          },
          required: ['projectName', 'databaseName', 'databaseUser', 'databasePassword', 'databaseDb'],
        },
      },
      {
        name: 'create_docker_compose_service',
        description:
          'Create a Docker Compose service. The docker-compose content will be base64 encoded automatically.',
        inputSchema: {
          type: 'object',
          properties: {
            projectName: {
              type: 'string',
              description: 'Project name or UUID',
            },
            serverUuid: {
              type: 'string',
              description: 'Server UUID (optional, defaults to first available)',
            },
            destinationUuid: {
              type: 'string',
              description: 'Destination UUID (optional, defaults to first available)',
            },
            serviceName: {
              type: 'string',
              description: 'Service name',
            },
            serviceDescription: {
              type: 'string',
              description: 'Service description (optional)',
            },
            dockerComposeContent: {
              type: 'string',
              description: 'Docker Compose YAML content (will be base64 encoded)',
            },
            environmentName: {
              type: 'string',
              description: 'Environment name (default: production)',
            },
            instantDeploy: {
              type: 'boolean',
              description: 'Deploy immediately (default: false)',
            },
          },
          required: ['projectName', 'serviceName', 'dockerComposeContent'],
        },
      },
      {
        name: 'start_service',
        description:
          'Start a Docker Compose service. Use this after creating a service with instantDeploy=false.',
        inputSchema: {
          type: 'object',
          properties: {
            serviceUuid: {
              type: 'string',
              description: 'Service UUID',
            },
          },
          required: ['serviceUuid'],
        },
      },
      {
        name: 'restart_service',
        description:
          'Restart a Docker Compose service. Useful for applying configuration changes.',
        inputSchema: {
          type: 'object',
          properties: {
            serviceUuid: {
              type: 'string',
              description: 'Service UUID',
            },
          },
          required: ['serviceUuid'],
        },
      },
      {
        name: 'get_service_status',
        description:
          'Get the status of a service including all applications and databases. Can optionally wait for the service to become healthy.',
        inputSchema: {
          type: 'object',
          properties: {
            serviceUuid: {
              type: 'string',
              description: 'Service UUID',
            },
            waitForHealthy: {
              type: 'boolean',
              description: 'Wait for service to become healthy (default: false)',
            },
            timeoutSeconds: {
              type: 'number',
              description: 'Timeout in seconds when waiting (default: 300)',
            },
          },
          required: ['serviceUuid'],
        },
      },
      {
        name: 'list_services',
        description:
          'List all Docker Compose services in your Coolify instance.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'deploy_node_postgres_stack',
        description:
          'High-level orchestration tool that deploys a complete Node.js + PostgreSQL stack. This handles: 1) Project creation, 2) PostgreSQL database setup, 3) Docker Compose service creation, 4) Service deployment, 5) Health monitoring. This is the recommended way to deploy Node.js apps with PostgreSQL.',
        inputSchema: {
          type: 'object',
          properties: {
            projectName: {
              type: 'string',
              description: 'Project name',
            },
            projectDescription: {
              type: 'string',
              description: 'Project description (optional)',
            },
            databaseName: {
              type: 'string',
              description: 'Database name',
            },
            databaseUser: {
              type: 'string',
              description: 'Database user (default: postgres)',
            },
            databasePassword: {
              type: 'string',
              description: 'Database password',
            },
            databaseDb: {
              type: 'string',
              description: 'Database name (postgres_db)',
            },
            serviceName: {
              type: 'string',
              description: 'Service name',
            },
            serviceDescription: {
              type: 'string',
              description: 'Service description (optional)',
            },
            dockerComposeContent: {
              type: 'string',
              description: 'Docker Compose YAML content',
            },
            serverUuid: {
              type: 'string',
              description: 'Server UUID (optional)',
            },
            destinationUuid: {
              type: 'string',
              description: 'Destination UUID (optional)',
            },
            environmentName: {
              type: 'string',
              description: 'Environment name (default: production)',
            },
            waitForHealthy: {
              type: 'boolean',
              description: 'Wait for services to become healthy (default: true)',
            },
            timeoutSeconds: {
              type: 'number',
              description: 'Timeout in seconds (default: 600)',
            },
          },
          required: [
            'projectName',
            'databaseName',
            'databasePassword',
            'databaseDb',
            'serviceName',
            'dockerComposeContent',
          ],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    switch (name) {
      case 'configure_coolify':
        return await configureCoolify(configureCoolifySchema.parse(args));

      case 'list_servers':
        return await listServers();

      case 'list_projects':
        return await listProjects();

      case 'create_project':
        return await createProject(createProjectSchema.parse(args));

      case 'create_postgres_database':
        return await createPostgresDatabase(createPostgresDatabaseSchema.parse(args));

      case 'create_docker_compose_service':
        return await createDockerComposeService(createDockerComposeServiceSchema.parse(args));

      case 'start_service':
        return await startService(startServiceSchema.parse(args));

      case 'restart_service':
        return await restartService(restartServiceSchema.parse(args));

      case 'get_service_status':
        return await getServiceStatus(getServiceStatusSchema.parse(args));

      case 'list_services':
        return await listServices();

      case 'deploy_node_postgres_stack':
        return await deployNodePostgresStack(deployNodePostgresStackSchema.parse(args));

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Coolify MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
