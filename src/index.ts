#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import axios, { AxiosResponse } from "axios";
import { z } from "zod";

// Environment variables schema
const EnvSchema = z.object({
  COOLIFY_URL: z.string().url().optional(),
  COOLIFY_API_TOKEN: z.string().optional(),
});

// API schemas
const CreateProjectSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
});

const CreateDatabaseSchema = z.object({
  server_uuid: z.string(),
  project_uuid: z.string(),
  environment_name: z.string().default("production"),
  name: z.string(),
  postgres_user: z.string(),
  postgres_password: z.string(),
  postgres_db: z.string(),
  image: z.string().default("postgres:15-alpine"),
  instant_deploy: z.boolean().default(true),
  destination_uuid: z.string(),
});

const CreateServiceSchema = z.object({
  server_uuid: z.string(),
  project_uuid: z.string(),
  environment_name: z.string().default("production"),
  name: z.string(),
  description: z.string().optional(),
  docker_compose_raw: z.string(),
  instant_deploy: z.boolean().default(false),
  destination_uuid: z.string(),
});

// Coolify API client
class CoolifyAPI {
  private baseURL: string;
  private token: string;
  private headers: Record<string, string>;

  constructor(baseURL: string, token: string) {
    this.baseURL = baseURL.replace(/\/$/, ""); // Remove trailing slash
    this.token = token;
    this.headers = {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
      "Accept": "application/json",
    };
  }

  private async makeRequest(
    method: "GET" | "POST",
    endpoint: string,
    data?: any
  ): Promise<any> {
    try {
      const response: AxiosResponse = await axios({
        method,
        url: `${this.baseURL}/api/v1${endpoint}`,
        headers: this.headers,
        data,
        timeout: 30000,
      });
      return response.data;
    } catch (error: any) {
      if (error.response) {
        throw new Error(
          `API Error: ${error.response.status} - ${JSON.stringify(error.response.data)}`
        );
      } else if (error.request) {
        throw new Error("No response received from Coolify API");
      } else {
        throw new Error(`Request failed: ${error.message}`);
      }
    }
  }

  async createProject(data: z.infer<typeof CreateProjectSchema>) {
    return this.makeRequest("POST", "/projects", data);
  }

  async listProjects() {
    return this.makeRequest("GET", "/projects");
  }

  async getProject(id: string) {
    return this.makeRequest("GET", `/projects/${id}`);
  }

  async createDatabase(data: z.infer<typeof CreateDatabaseSchema>) {
    return this.makeRequest("POST", "/databases/postgresql", data);
  }

  async createService(data: z.infer<typeof CreateServiceSchema>) {
    return this.makeRequest("POST", "/services", data);
  }

  async listServices() {
    return this.makeRequest("GET", "/services");
  }

  async getService(uuid: string) {
    return this.makeRequest("GET", `/services/${uuid}`);
  }

  async startService(uuid: string) {
    return this.makeRequest("POST", `/services/${uuid}/start`);
  }

  async restartService(uuid: string) {
    return this.makeRequest("POST", `/services/${uuid}/restart`);
  }

  async stopService(uuid: string) {
    return this.makeRequest("POST", `/services/${uuid}/stop`);
  }
}

// Server implementation
class CoolifyMCPServer {
  private server: Server;
  private api: CoolifyAPI | null = null;

  constructor() {
    this.server = new Server(
      {
        name: "coolify-deploy-mcp-server",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
  }

  private initializeAPI(): CoolifyAPI {
    if (this.api) return this.api;

    const env = EnvSchema.parse(process.env);
    
    if (!env.COOLIFY_URL || !env.COOLIFY_API_TOKEN) {
      throw new Error(
        "COOLIFY_URL and COOLIFY_API_TOKEN environment variables are required"
      );
    }

    this.api = new CoolifyAPI(env.COOLIFY_URL, env.COOLIFY_API_TOKEN);
    return this.api;
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: "create_project",
            description: "Create a new project in Coolify",
            inputSchema: {
              type: "object",
              properties: {
                name: {
                  type: "string",
                  description: "Project name",
                },
                description: {
                  type: "string",
                  description: "Project description (optional)",
                },
              },
              required: ["name"],
            },
          },
          {
            name: "list_projects",
            description: "List all projects in Coolify",
            inputSchema: {
              type: "object",
              properties: {},
            },
          },
          {
            name: "get_project",
            description: "Get details of a specific project",
            inputSchema: {
              type: "object",
              properties: {
                id: {
                  type: "string",
                  description: "Project ID or UUID",
                },
              },
              required: ["id"],
            },
          },
          {
            name: "create_database",
            description: "Create a PostgreSQL database instance",
            inputSchema: {
              type: "object",
              properties: {
                server_uuid: {
                  type: "string",
                  description: "Server UUID where the database will be deployed",
                },
                project_uuid: {
                  type: "string",
                  description: "Project UUID to contain the database",
                },
                environment_name: {
                  type: "string",
                  description: "Environment name (default: production)",
                  default: "production",
                },
                name: {
                  type: "string",
                  description: "Database name",
                },
                postgres_user: {
                  type: "string",
                  description: "PostgreSQL username",
                },
                postgres_password: {
                  type: "string",
                  description: "PostgreSQL password",
                },
                postgres_db: {
                  type: "string",
                  description: "PostgreSQL database name",
                },
                image: {
                  type: "string",
                  description: "PostgreSQL Docker image (default: postgres:15-alpine)",
                  default: "postgres:15-alpine",
                },
                instant_deploy: {
                  type: "boolean",
                  description: "Deploy immediately (default: true)",
                  default: true,
                },
                destination_uuid: {
                  type: "string",
                  description: "Destination UUID for deployment",
                },
              },
              required: [
                "server_uuid",
                "project_uuid",
                "name",
                "postgres_user",
                "postgres_password",
                "postgres_db",
                "destination_uuid",
              ],
            },
          },
          {
            name: "create_service",
            description: "Create a Docker Compose service in Coolify",
            inputSchema: {
              type: "object",
              properties: {
                server_uuid: {
                  type: "string",
                  description: "Server UUID where the service will be deployed",
                },
                project_uuid: {
                  type: "string",
                  description: "Project UUID to contain the service",
                },
                environment_name: {
                  type: "string",
                  description: "Environment name (default: production)",
                  default: "production",
                },
                name: {
                  type: "string",
                  description: "Service name",
                },
                description: {
                  type: "string",
                  description: "Service description (optional)",
                },
                docker_compose_content: {
                  type: "string",
                  description: "Docker Compose YAML content (will be base64 encoded automatically)",
                },
                instant_deploy: {
                  type: "boolean",
                  description: "Deploy immediately (default: false)",
                  default: false,
                },
                destination_uuid: {
                  type: "string",
                  description: "Destination UUID for deployment",
                },
              },
              required: [
                "server_uuid",
                "project_uuid",
                "name",
                "docker_compose_content",
                "destination_uuid",
              ],
            },
          },
          {
            name: "list_services",
            description: "List all services in Coolify",
            inputSchema: {
              type: "object",
              properties: {},
            },
          },
          {
            name: "get_service",
            description: "Get details of a specific service",
            inputSchema: {
              type: "object",
              properties: {
                uuid: {
                  type: "string",
                  description: "Service UUID",
                },
              },
              required: ["uuid"],
            },
          },
          {
            name: "start_service",
            description: "Start a service",
            inputSchema: {
              type: "object",
              properties: {
                uuid: {
                  type: "string",
                  description: "Service UUID",
                },
              },
              required: ["uuid"],
            },
          },
          {
            name: "restart_service",
            description: "Restart a service",
            inputSchema: {
              type: "object",
              properties: {
                uuid: {
                  type: "string",
                  description: "Service UUID",
                },
              },
              required: ["uuid"],
            },
          },
          {
            name: "stop_service",
            description: "Stop a service",
            inputSchema: {
              type: "object",
              properties: {
                uuid: {
                  type: "string",
                  description: "Service UUID",
                },
              },
              required: ["uuid"],
            },
          },
          {
            name: "deploy_full_stack",
            description: "Deploy a complete Node.js application with PostgreSQL database using the documented workflow",
            inputSchema: {
              type: "object",
              properties: {
                project_name: {
                  type: "string",
                  description: "Name for the project",
                },
                project_description: {
                  type: "string",
                  description: "Description for the project (optional)",
                },
                server_uuid: {
                  type: "string",
                  description: "Server UUID where resources will be deployed",
                },
                destination_uuid: {
                  type: "string",
                  description: "Destination UUID for deployment",
                },
                database_name: {
                  type: "string",
                  description: "PostgreSQL database name",
                },
                database_user: {
                  type: "string",
                  description: "PostgreSQL username",
                },
                database_password: {
                  type: "string",
                  description: "PostgreSQL password",
                },
                docker_compose_content: {
                  type: "string",
                  description: "Docker Compose YAML content for the application stack",
                },
                service_name: {
                  type: "string",
                  description: "Name for the Docker Compose service",
                },
                service_description: {
                  type: "string",
                  description: "Description for the service (optional)",
                },
              },
              required: [
                "project_name",
                "server_uuid",
                "destination_uuid",
                "database_name",
                "database_user",
                "database_password",
                "docker_compose_content",
                "service_name",
              ],
            },
          },
        ] as Tool[],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const api = this.initializeAPI();
      
      try {
        switch (request.params.name) {
          case "create_project": {
            const args = CreateProjectSchema.parse(request.params.arguments);
            const result = await api.createProject(args);
            return {
              content: [
                {
                  type: "text",
                  text: `Project created successfully!\n\nProject Details:\n${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "list_projects": {
            const result = await api.listProjects();
            return {
              content: [
                {
                  type: "text",
                  text: `Projects:\n${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "get_project": {
            const { id } = request.params.arguments as { id: string };
            const result = await api.getProject(id);
            return {
              content: [
                {
                  type: "text",
                  text: `Project Details:\n${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "create_database": {
            const args = CreateDatabaseSchema.parse(request.params.arguments);
            const result = await api.createDatabase(args);
            return {
              content: [
                {
                  type: "text",
                  text: `Database created successfully!\n\nDatabase Details:\n${JSON.stringify(result, null, 2)}\n\nConnection URL: ${result.internal_db_url || 'Check database details in Coolify UI'}`,
                },
              ],
            };
          }

          case "create_service": {
            const args = request.params.arguments as any;
            
            // Base64 encode the docker compose content
            const docker_compose_raw = Buffer.from(args.docker_compose_content, 'utf8').toString('base64');
            
            const serviceData = CreateServiceSchema.parse({
              ...args,
              docker_compose_raw,
            });

            const result = await api.createService(serviceData);
            return {
              content: [
                {
                  type: "text",
                  text: `Service created successfully!\n\nService Details:\n${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "list_services": {
            const result = await api.listServices();
            return {
              content: [
                {
                  type: "text",
                  text: `Services:\n${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "get_service": {
            const { uuid } = request.params.arguments as { uuid: string };
            const result = await api.getService(uuid);
            return {
              content: [
                {
                  type: "text",
                  text: `Service Details:\n${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "start_service": {
            const { uuid } = request.params.arguments as { uuid: string };
            const result = await api.startService(uuid);
            return {
              content: [
                {
                  type: "text",
                  text: `Service start command sent!\n\nResult: ${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "restart_service": {
            const { uuid } = request.params.arguments as { uuid: string };
            const result = await api.restartService(uuid);
            return {
              content: [
                {
                  type: "text",
                  text: `Service restart command sent!\n\nResult: ${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "stop_service": {
            const { uuid } = request.params.arguments as { uuid: string };
            const result = await api.stopService(uuid);
            return {
              content: [
                {
                  type: "text",
                  text: `Service stop command sent!\n\nResult: ${JSON.stringify(result, null, 2)}`,
                },
              ],
            };
          }

          case "deploy_full_stack": {
            const args = request.params.arguments as any;
            let deploymentLog = "🚀 Starting full-stack deployment...\n\n";

            // Step 1: Create project
            deploymentLog += "📁 Step 1: Creating project...\n";
            const project = await api.createProject({
              name: args.project_name,
              description: args.project_description,
            });
            const projectUuid = project.uuid || project.id;
            deploymentLog += `✅ Project created: ${projectUuid}\n\n`;

            // Step 2: Create database
            deploymentLog += "🗄️ Step 2: Creating PostgreSQL database...\n";
            const database = await api.createDatabase({
              server_uuid: args.server_uuid,
              project_uuid: projectUuid,
              environment_name: "production",
              name: args.database_name,
              postgres_user: args.database_user,
              postgres_password: args.database_password,
              postgres_db: args.database_name,
              image: "postgres:15-alpine",
              instant_deploy: true,
              destination_uuid: args.destination_uuid,
            });
            const dbUuid = database.uuid;
            const dbConnectionUrl = database.internal_db_url;
            deploymentLog += `✅ Database created: ${dbUuid}\n`;
            deploymentLog += `🔗 Connection URL: ${dbConnectionUrl}\n\n`;

            // Step 3: Create service
            deploymentLog += "🐳 Step 3: Creating Docker Compose service...\n";
            const docker_compose_raw = Buffer.from(args.docker_compose_content, 'utf8').toString('base64');
            
            const service = await api.createService({
              server_uuid: args.server_uuid,
              project_uuid: projectUuid,
              environment_name: "production",
              name: args.service_name,
              description: args.service_description,
              docker_compose_raw,
              instant_deploy: false,
              destination_uuid: args.destination_uuid,
            });
            const serviceUuid = service.uuid;
            deploymentLog += `✅ Service created: ${serviceUuid}\n\n`;

            // Step 4: Start service
            deploymentLog += "▶️ Step 4: Starting service...\n";
            const startResult = await api.startService(serviceUuid);
            deploymentLog += `✅ Service start initiated\n\n`;

            deploymentLog += "🎉 Deployment completed successfully!\n\n";
            deploymentLog += "📋 Summary:\n";
            deploymentLog += `- Project UUID: ${projectUuid}\n`;
            deploymentLog += `- Database UUID: ${dbUuid}\n`;
            deploymentLog += `- Database Connection: ${dbConnectionUrl}\n`;
            deploymentLog += `- Service UUID: ${serviceUuid}\n\n`;
            deploymentLog += "💡 Next steps:\n";
            deploymentLog += "1. Monitor service status in Coolify UI\n";
            deploymentLog += "2. Configure environment variables if needed\n";
            deploymentLog += "3. Check application logs for any issues\n";
            deploymentLog += "4. Set up domain and SSL if required\n";

            return {
              content: [
                {
                  type: "text",
                  text: deploymentLog,
                },
              ],
            };
          }

          default:
            throw new Error(`Unknown tool: ${request.params.name}`);
        }
      } catch (error: any) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Coolify Deploy MCP server running on stdio");
  }
}

// Start the server
const server = new CoolifyMCPServer();
server.run().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});