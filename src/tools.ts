/**
 * MCP Tools for Coolify Deployment
 */

import { z } from 'zod';
import { CoolifyClient } from './coolify-client.js';
import { configManager } from './config.js';
import { NodePostgresDeploymentConfig } from './types.js';

/**
 * Tool: Configure Coolify
 */
export const configureCoolifySchema = z.object({
  url: z.string().url().describe('Coolify instance URL (e.g., https://coolify.example.com)'),
  apiKey: z.string().min(20).describe('Coolify API key'),
});

export async function configureCoolify(args: z.infer<typeof configureCoolifySchema>) {
  try {
    // Validate configuration
    const validation = configManager.validate(args);
    if (!validation.valid) {
      return {
        content: [
          {
            type: 'text',
            text: `Configuration validation failed: ${validation.error}`,
          },
        ],
      };
    }

    // Save configuration
    configManager.save(args);

    // Test connection
    const client = new CoolifyClient();
    const testResult = await client.testConnection();

    if (!testResult.success) {
      return {
        content: [
          {
            type: 'text',
            text: `Configuration saved but connection test failed: ${testResult.message}\nPlease verify your URL and API key.`,
          },
        ],
      };
    }

    return {
      content: [
        {
          type: 'text',
          text: `Coolify configured successfully!\nURL: ${args.url}\nConnection test: ${testResult.message}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to configure Coolify: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: List Servers
 */
export const listServersSchema = z.object({});

export async function listServers() {
  try {
    const client = new CoolifyClient();
    const servers = await client.listServers();

    if (servers.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'No servers found in your Coolify instance.',
          },
        ],
      };
    }

    const serverList = servers
      .map(
        (s) =>
          `- ${s.name} (${s.uuid})\n  IP: ${s.ip}\n  Description: ${s.description || 'N/A'}`
      )
      .join('\n\n');

    return {
      content: [
        {
          type: 'text',
          text: `Found ${servers.length} server(s):\n\n${serverList}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to list servers: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: List Projects
 */
export const listProjectsSchema = z.object({});

export async function listProjects() {
  try {
    const client = new CoolifyClient();
    const projects = await client.listProjects();

    if (projects.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'No projects found in your Coolify instance.',
          },
        ],
      };
    }

    const projectList = projects
      .map((p) => `- ${p.name} (${p.uuid})\n  Description: ${p.description || 'N/A'}`)
      .join('\n\n');

    return {
      content: [
        {
          type: 'text',
          text: `Found ${projects.length} project(s):\n\n${projectList}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to list projects: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Create Project
 */
export const createProjectSchema = z.object({
  name: z.string().describe('Project name'),
  description: z.string().optional().describe('Project description'),
});

export async function createProject(args: z.infer<typeof createProjectSchema>) {
  try {
    const client = new CoolifyClient();
    const project = await client.ensureProject(args.name, args.description);

    return {
      content: [
        {
          type: 'text',
          text: `Project created/retrieved successfully!\nName: ${project.name}\nUUID: ${project.uuid}\nDescription: ${project.description || 'N/A'}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to create project: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Create PostgreSQL Database
 */
export const createPostgresDatabaseSchema = z.object({
  projectName: z.string().describe('Project name or UUID'),
  serverUuid: z.string().optional().describe('Server UUID (defaults to first available)'),
  destinationUuid: z.string().optional().describe('Destination UUID (defaults to first available)'),
  databaseName: z.string().describe('Database name'),
  databaseUser: z.string().describe('Database user'),
  databasePassword: z.string().describe('Database password'),
  databaseDb: z.string().describe('Database name (postgres_db)'),
  environmentName: z.string().default('production').describe('Environment name'),
  image: z.string().default('postgres:15-alpine').describe('PostgreSQL Docker image'),
  instantDeploy: z.boolean().default(true).describe('Deploy immediately'),
});

export async function createPostgresDatabase(
  args: z.infer<typeof createPostgresDatabaseSchema>
) {
  try {
    const client = new CoolifyClient();

    // Get or create project
    const project = await client.ensureProject(args.projectName);

    // Get server
    let serverUuid = args.serverUuid;
    if (!serverUuid) {
      const servers = await client.listServers();
      if (servers.length === 0) {
        throw new Error('No servers available');
      }
      serverUuid = servers[0].uuid;
      console.log(`Using first available server: ${servers[0].name} (${serverUuid})`);
    }

    // Get destination
    let destinationUuid = args.destinationUuid;
    if (!destinationUuid) {
      const destinations = await client.listDestinations(serverUuid);
      if (destinations.length === 0) {
        throw new Error(`No destinations available for server ${serverUuid}`);
      }
      destinationUuid = destinations[0].uuid;
      console.log(
        `Using first available destination: ${destinations[0].name} (${destinationUuid})`
      );
    }

    // Create database
    const database = await client.createPostgresDatabase({
      serverUuid,
      projectUuid: project.uuid,
      destinationUuid,
      environmentName: args.environmentName,
      name: args.databaseName,
      postgresUser: args.databaseUser,
      postgresPassword: args.databasePassword,
      postgresDb: args.databaseDb,
      image: args.image,
      instantDeploy: args.instantDeploy,
    });

    return {
      content: [
        {
          type: 'text',
          text: `PostgreSQL database created successfully!\n\nDatabase Details:\n- Name: ${database.name}\n- UUID: ${database.uuid}\n- User: ${database.postgres_user}\n- Database: ${database.postgres_db}\n- Internal URL: ${database.internal_db_url}\n- Status: ${database.status}\n\nProject: ${project.name} (${project.uuid})`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to create PostgreSQL database: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Create Docker Compose Service
 */
export const createDockerComposeServiceSchema = z.object({
  projectName: z.string().describe('Project name or UUID'),
  serverUuid: z.string().optional().describe('Server UUID (defaults to first available)'),
  destinationUuid: z.string().optional().describe('Destination UUID (defaults to first available)'),
  serviceName: z.string().describe('Service name'),
  serviceDescription: z.string().optional().describe('Service description'),
  dockerComposeContent: z.string().describe('Docker Compose YAML content (will be base64 encoded)'),
  environmentName: z.string().default('production').describe('Environment name'),
  instantDeploy: z.boolean().default(false).describe('Deploy immediately'),
});

export async function createDockerComposeService(
  args: z.infer<typeof createDockerComposeServiceSchema>
) {
  try {
    const client = new CoolifyClient();

    // Get or create project
    const project = await client.ensureProject(args.projectName);

    // Get server
    let serverUuid = args.serverUuid;
    if (!serverUuid) {
      const servers = await client.listServers();
      if (servers.length === 0) {
        throw new Error('No servers available');
      }
      serverUuid = servers[0].uuid;
      console.log(`Using first available server: ${servers[0].name} (${serverUuid})`);
    }

    // Get destination
    let destinationUuid = args.destinationUuid;
    if (!destinationUuid) {
      const destinations = await client.listDestinations(serverUuid);
      if (destinations.length === 0) {
        throw new Error(`No destinations available for server ${serverUuid}`);
      }
      destinationUuid = destinations[0].uuid;
      console.log(
        `Using first available destination: ${destinations[0].name} (${destinationUuid})`
      );
    }

    // Base64 encode docker-compose content
    const dockerComposeBase64 = Buffer.from(args.dockerComposeContent).toString('base64');

    // Create service
    const service = await client.createDockerComposeService({
      serverUuid,
      projectUuid: project.uuid,
      destinationUuid,
      environmentName: args.environmentName,
      name: args.serviceName,
      description: args.serviceDescription,
      dockerComposeRaw: dockerComposeBase64,
      instantDeploy: args.instantDeploy,
    });

    return {
      content: [
        {
          type: 'text',
          text: `Docker Compose service created successfully!\n\nService Details:\n- Name: ${service.name}\n- UUID: ${service.uuid}\n- Status: ${service.status}\n- Description: ${service.description || 'N/A'}\n\nProject: ${project.name} (${project.uuid})\n\n${args.instantDeploy ? 'Service is being deployed...' : 'Service created but not deployed. Use start_service to deploy.'}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to create Docker Compose service: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Start Service
 */
export const startServiceSchema = z.object({
  serviceUuid: z.string().describe('Service UUID'),
});

export async function startService(args: z.infer<typeof startServiceSchema>) {
  try {
    const client = new CoolifyClient();
    const result = await client.startService(args.serviceUuid);

    return {
      content: [
        {
          type: 'text',
          text: `Service start initiated!\n\nMessage: ${result.message}\nService UUID: ${args.serviceUuid}\n\nUse get_service_status to monitor deployment progress.`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to start service: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Restart Service
 */
export const restartServiceSchema = z.object({
  serviceUuid: z.string().describe('Service UUID'),
});

export async function restartService(args: z.infer<typeof restartServiceSchema>) {
  try {
    const client = new CoolifyClient();
    const result = await client.restartService(args.serviceUuid);

    return {
      content: [
        {
          type: 'text',
          text: `Service restart initiated!\n\nMessage: ${result.message}\nService UUID: ${args.serviceUuid}\n\nUse get_service_status to monitor restart progress.`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to restart service: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Get Service Status
 */
export const getServiceStatusSchema = z.object({
  serviceUuid: z.string().describe('Service UUID'),
  waitForHealthy: z.boolean().default(false).describe('Wait for service to become healthy'),
  timeoutSeconds: z.number().default(300).describe('Timeout in seconds (when waiting)'),
});

export async function getServiceStatus(args: z.infer<typeof getServiceStatusSchema>) {
  try {
    const client = new CoolifyClient();

    if (args.waitForHealthy) {
      console.log(`Waiting for service to become healthy (timeout: ${args.timeoutSeconds}s)...`);
      const status = await client.waitForServiceHealthy(
        args.serviceUuid,
        args.timeoutSeconds * 1000
      );

      return {
        content: [
          {
            type: 'text',
            text: `Service is healthy!\n\nService: ${status.name} (${status.uuid})\nStatus: ${status.status}\n\nApplications:\n${status.applications.map((app) => `- ${app.name}: ${app.status}${app.fqdn ? ` (${app.fqdn})` : ''}`).join('\n')}\n\nDatabases:\n${status.databases.map((db) => `- ${db.name}: ${db.status}`).join('\n')}`,
          },
        ],
      };
    }

    const status = await client.getServiceStatus(args.serviceUuid);

    return {
      content: [
        {
          type: 'text',
          text: `Service Status:\n\nService: ${status.name} (${status.uuid})\nStatus: ${status.status}\n\nApplications:\n${status.applications.map((app) => `- ${app.name}: ${app.status}${app.fqdn ? ` (${app.fqdn})` : ''}`).join('\n') || 'None'}\n\nDatabases:\n${status.databases.map((db) => `- ${db.name}: ${db.status}${db.internal_db_url ? `\n  URL: ${db.internal_db_url}` : ''}`).join('\n') || 'None'}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to get service status: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: List Services
 */
export const listServicesSchema = z.object({});

export async function listServices() {
  try {
    const client = new CoolifyClient();
    const services = await client.listServices();

    if (services.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'No services found in your Coolify instance.',
          },
        ],
      };
    }

    const serviceList = services
      .map(
        (s) =>
          `- ${s.name} (${s.uuid})\n  Status: ${s.status}\n  Description: ${s.description || 'N/A'}`
      )
      .join('\n\n');

    return {
      content: [
        {
          type: 'text',
          text: `Found ${services.length} service(s):\n\n${serviceList}`,
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to list services: ${error.message}`,
        },
      ],
    };
  }
}

/**
 * Tool: Deploy Node.js + PostgreSQL Stack
 * High-level orchestration tool that handles the entire deployment
 */
export const deployNodePostgresStackSchema = z.object({
  projectName: z.string().describe('Project name'),
  projectDescription: z.string().optional().describe('Project description'),

  // Database configuration
  databaseName: z.string().describe('Database name'),
  databaseUser: z.string().default('postgres').describe('Database user'),
  databasePassword: z.string().describe('Database password'),
  databaseDb: z.string().describe('Database name (postgres_db)'),

  // Service configuration
  serviceName: z.string().describe('Service name'),
  serviceDescription: z.string().optional().describe('Service description'),
  dockerComposeContent: z.string().describe('Docker Compose YAML content'),

  // Optional overrides
  serverUuid: z.string().optional().describe('Server UUID'),
  destinationUuid: z.string().optional().describe('Destination UUID'),
  environmentName: z.string().default('production').describe('Environment name'),

  // Deployment options
  waitForHealthy: z.boolean().default(true).describe('Wait for services to become healthy'),
  timeoutSeconds: z.number().default(600).describe('Timeout in seconds'),
});

export async function deployNodePostgresStack(
  args: z.infer<typeof deployNodePostgresStackSchema>
) {
  try {
    const client = new CoolifyClient();
    const deploymentLog: string[] = [];

    deploymentLog.push('🚀 Starting Node.js + PostgreSQL deployment...\n');

    // Step 1: Create/Get Project
    deploymentLog.push('📁 Step 1: Setting up project...');
    const project = await client.ensureProject(args.projectName, args.projectDescription);
    deploymentLog.push(`✅ Project ready: ${project.name} (${project.uuid})\n`);

    // Step 2: Get server and destination
    deploymentLog.push('🖥️  Step 2: Selecting server and destination...');
    let serverUuid = args.serverUuid;
    if (!serverUuid) {
      const servers = await client.listServers();
      if (servers.length === 0) throw new Error('No servers available');
      serverUuid = servers[0].uuid;
      deploymentLog.push(`Using server: ${servers[0].name} (${serverUuid})`);
    }

    let destinationUuid = args.destinationUuid;
    if (!destinationUuid) {
      const destinations = await client.listDestinations(serverUuid);
      if (destinations.length === 0) {
        throw new Error(`No destinations available for server ${serverUuid}`);
      }
      destinationUuid = destinations[0].uuid;
      deploymentLog.push(`Using destination: ${destinations[0].name} (${destinationUuid})`);
    }
    deploymentLog.push('✅ Server and destination selected\n');

    // Step 3: Create PostgreSQL Database
    deploymentLog.push('🐘 Step 3: Creating PostgreSQL database...');
    const database = await client.createPostgresDatabase({
      serverUuid,
      projectUuid: project.uuid,
      destinationUuid,
      environmentName: args.environmentName,
      name: args.databaseName,
      postgresUser: args.databaseUser,
      postgresPassword: args.databasePassword,
      postgresDb: args.databaseDb,
      image: 'postgres:15-alpine',
      instantDeploy: true,
    });
    deploymentLog.push(
      `✅ Database created: ${database.name} (${database.uuid})`
    );
    deploymentLog.push(`   Internal URL: ${database.internal_db_url}\n`);

    // Step 4: Create Docker Compose Service
    deploymentLog.push('🐳 Step 4: Creating Docker Compose service...');
    const dockerComposeBase64 = Buffer.from(args.dockerComposeContent).toString('base64');
    const service = await client.createDockerComposeService({
      serverUuid,
      projectUuid: project.uuid,
      destinationUuid,
      environmentName: args.environmentName,
      name: args.serviceName,
      description: args.serviceDescription,
      dockerComposeRaw: dockerComposeBase64,
      instantDeploy: false,
    });
    deploymentLog.push(`✅ Service created: ${service.name} (${service.uuid})\n`);

    // Step 5: Start Service
    deploymentLog.push('▶️  Step 5: Starting service...');
    await client.startService(service.uuid);
    deploymentLog.push('✅ Service start initiated\n');

    // Step 6: Wait for healthy status (if requested)
    if (args.waitForHealthy) {
      deploymentLog.push(
        `⏳ Step 6: Waiting for service to become healthy (timeout: ${args.timeoutSeconds}s)...`
      );
      const status = await client.waitForServiceHealthy(
        service.uuid,
        args.timeoutSeconds * 1000
      );
      deploymentLog.push('✅ Service is healthy!\n');
      deploymentLog.push(`📊 Final Status:\n`);
      deploymentLog.push(`   Service: ${status.name} - ${status.status}\n`);
      deploymentLog.push(`   Applications:`);
      status.applications.forEach((app) => {
        deploymentLog.push(
          `     - ${app.name}: ${app.status}${app.fqdn ? ` (${app.fqdn})` : ''}`
        );
      });
      deploymentLog.push(`\n   Databases:`);
      status.databases.forEach((db) => {
        deploymentLog.push(`     - ${db.name}: ${db.status}`);
      });
    }

    deploymentLog.push('\n🎉 Deployment completed successfully!');
    deploymentLog.push(`\n📝 Summary:`);
    deploymentLog.push(`   Project: ${project.name} (${project.uuid})`);
    deploymentLog.push(`   Database: ${database.name} (${database.uuid})`);
    deploymentLog.push(`   Database URL: ${database.internal_db_url}`);
    deploymentLog.push(`   Service: ${service.name} (${service.uuid})`);
    deploymentLog.push(
      `\n💡 Use get_service_status with serviceUuid="${service.uuid}" to check status anytime.`
    );

    return {
      content: [
        {
          type: 'text',
          text: deploymentLog.join('\n'),
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Deployment failed: ${error.message}\n\nPlease check the Coolify UI for more details and logs.`,
        },
      ],
    };
  }
}
