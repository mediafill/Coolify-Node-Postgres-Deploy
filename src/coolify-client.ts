/**
 * Coolify API Client
 * Robust HTTP client with retry logic, error handling, and fallback mechanisms
 */

import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';
import axiosRetry from 'axios-retry';
import { configManager } from './config.js';
import {
  CoolifyProject,
  CoolifyServer,
  CoolifyDestination,
  PostgresDatabase,
  DockerComposeService,
  ServiceStatus,
  ApiError,
} from './types.js';

export class CoolifyClient {
  private client: AxiosInstance;

  constructor() {
    const config = configManager.get();

    this.client = axios.create({
      baseURL: `${config.url}/api/v1`,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      timeout: 30000, // 30 seconds
    });

    // Configure retry logic with exponential backoff
    axiosRetry(this.client, {
      retries: 4,
      retryDelay: (retryCount) => {
        // Exponential backoff: 2s, 4s, 8s, 16s
        return Math.pow(2, retryCount) * 1000;
      },
      retryCondition: (error) => {
        // Retry on network errors or 5xx server errors
        return (
          axiosRetry.isNetworkOrIdempotentRequestError(error) ||
          (error.response?.status !== undefined && error.response.status >= 500)
        );
      },
      onRetry: (retryCount, error, requestConfig) => {
        console.error(
          `Retry attempt ${retryCount} for ${requestConfig.url} due to: ${error.message}`
        );
      },
    });
  }

  /**
   * Handle API errors consistently
   */
  private handleError(error: any, operation: string): never {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      const status = axiosError.response?.status || 0;
      const data = axiosError.response?.data as any;

      const apiError: ApiError = {
        status,
        message: data?.message || axiosError.message || 'Unknown error',
        details: data,
      };

      throw new Error(
        `${operation} failed (HTTP ${status}): ${apiError.message}${
          data?.errors ? `\nValidation errors: ${JSON.stringify(data.errors)}` : ''
        }`
      );
    }

    throw new Error(`${operation} failed: ${error.message || 'Unknown error'}`);
  }

  /**
   * List all servers
   */
  async listServers(): Promise<CoolifyServer[]> {
    try {
      const response = await this.client.get('/servers');
      return response.data;
    } catch (error) {
      this.handleError(error, 'List servers');
    }
  }

  /**
   * Get server by UUID or name
   */
  async getServer(identifier: string): Promise<CoolifyServer | null> {
    try {
      const servers = await this.listServers();
      return (
        servers.find(
          (s) => s.uuid === identifier || s.name.toLowerCase() === identifier.toLowerCase()
        ) || null
      );
    } catch (error) {
      this.handleError(error, 'Get server');
    }
  }

  /**
   * List all destinations for a server
   */
  async listDestinations(serverUuid: string): Promise<CoolifyDestination[]> {
    try {
      const response = await this.client.get(`/servers/${serverUuid}/destinations`);
      return response.data;
    } catch (error) {
      this.handleError(error, 'List destinations');
    }
  }

  /**
   * List all projects
   */
  async listProjects(): Promise<CoolifyProject[]> {
    try {
      const response = await this.client.get('/projects');
      return response.data;
    } catch (error) {
      this.handleError(error, 'List projects');
    }
  }

  /**
   * Get project by UUID or name
   */
  async getProject(identifier: string): Promise<CoolifyProject | null> {
    try {
      const projects = await this.listProjects();
      return (
        projects.find(
          (p) => p.uuid === identifier || p.name.toLowerCase() === identifier.toLowerCase()
        ) || null
      );
    } catch (error) {
      this.handleError(error, 'Get project');
    }
  }

  /**
   * Create a new project
   */
  async createProject(name: string, description?: string): Promise<CoolifyProject> {
    try {
      const response = await this.client.post('/projects', {
        name,
        description: description || `Project for ${name}`,
      });
      return response.data;
    } catch (error) {
      this.handleError(error, 'Create project');
    }
  }

  /**
   * Create or get existing project
   */
  async ensureProject(name: string, description?: string): Promise<CoolifyProject> {
    const existing = await this.getProject(name);
    if (existing) {
      console.log(`Using existing project: ${existing.name} (${existing.uuid})`);
      return existing;
    }
    console.log(`Creating new project: ${name}`);
    return await this.createProject(name, description);
  }

  /**
   * Create PostgreSQL database
   */
  async createPostgresDatabase(params: {
    serverUuid: string;
    projectUuid: string;
    destinationUuid: string;
    environmentName: string;
    name: string;
    postgresUser: string;
    postgresPassword: string;
    postgresDb: string;
    image?: string;
    instantDeploy?: boolean;
  }): Promise<PostgresDatabase> {
    try {
      const response = await this.client.post('/databases/postgresql', {
        server_uuid: params.serverUuid,
        project_uuid: params.projectUuid,
        destination_uuid: params.destinationUuid,
        environment_name: params.environmentName,
        name: params.name,
        postgres_user: params.postgresUser,
        postgres_password: params.postgresPassword,
        postgres_db: params.postgresDb,
        image: params.image || 'postgres:15-alpine',
        instant_deploy: params.instantDeploy !== false, // Default to true
      });
      return response.data;
    } catch (error) {
      this.handleError(error, 'Create PostgreSQL database');
    }
  }

  /**
   * Create Docker Compose service
   */
  async createDockerComposeService(params: {
    serverUuid: string;
    projectUuid: string;
    destinationUuid: string;
    environmentName: string;
    name: string;
    description?: string;
    dockerComposeRaw: string; // Must be base64 encoded
    instantDeploy?: boolean;
  }): Promise<DockerComposeService> {
    try {
      const response = await this.client.post('/services', {
        server_uuid: params.serverUuid,
        project_uuid: params.projectUuid,
        destination_uuid: params.destinationUuid,
        environment_name: params.environmentName,
        name: params.name,
        description: params.description || `Service for ${params.name}`,
        docker_compose_raw: params.dockerComposeRaw,
        instant_deploy: params.instantDeploy || false,
      });
      return response.data;
    } catch (error) {
      this.handleError(error, 'Create Docker Compose service');
    }
  }

  /**
   * Start a service
   */
  async startService(serviceUuid: string): Promise<{ message: string }> {
    try {
      const response = await this.client.post(`/services/${serviceUuid}/start`);
      return response.data;
    } catch (error) {
      this.handleError(error, 'Start service');
    }
  }

  /**
   * Restart a service
   */
  async restartService(serviceUuid: string): Promise<{ message: string }> {
    try {
      const response = await this.client.post(`/services/${serviceUuid}/restart`);
      return response.data;
    } catch (error) {
      this.handleError(error, 'Restart service');
    }
  }

  /**
   * Stop a service
   */
  async stopService(serviceUuid: string): Promise<{ message: string }> {
    try {
      const response = await this.client.post(`/services/${serviceUuid}/stop`);
      return response.data;
    } catch (error) {
      this.handleError(error, 'Stop service');
    }
  }

  /**
   * Get service status
   */
  async getServiceStatus(serviceUuid: string): Promise<ServiceStatus> {
    try {
      const response = await this.client.get(`/services/${serviceUuid}`);
      const data = response.data;

      return {
        uuid: data.uuid,
        name: data.name,
        status: data.status,
        applications: (data.applications || []).map((app: any) => ({
          name: app.name,
          status: app.status,
          fqdn: app.fqdn,
        })),
        databases: (data.databases || []).map((db: any) => ({
          name: db.name,
          status: db.status,
          internal_db_url: db.internal_db_url,
        })),
      };
    } catch (error) {
      this.handleError(error, 'Get service status');
    }
  }

  /**
   * List all services
   */
  async listServices(): Promise<DockerComposeService[]> {
    try {
      const response = await this.client.get('/services');
      return response.data;
    } catch (error) {
      this.handleError(error, 'List services');
    }
  }

  /**
   * Wait for service to be healthy (with timeout)
   */
  async waitForServiceHealthy(
    serviceUuid: string,
    timeoutMs: number = 300000, // 5 minutes default
    pollIntervalMs: number = 10000 // 10 seconds
  ): Promise<ServiceStatus> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      const status = await this.getServiceStatus(serviceUuid);

      // Check if service and all components are healthy
      const isHealthy =
        status.status.includes('healthy') ||
        (status.applications.every((app) => app.status.includes('healthy') || app.status === 'running') &&
          status.databases.every((db) => db.status.includes('healthy') || db.status === 'running'));

      if (isHealthy) {
        return status;
      }

      // Check for failed states
      const hasFailed =
        status.status.includes('exited') ||
        status.applications.some((app) => app.status.includes('exited')) ||
        status.databases.some((db) => db.status.includes('exited'));

      if (hasFailed) {
        throw new Error(
          `Service entered failed state: ${status.status}\n` +
            `Applications: ${status.applications.map((a) => `${a.name}:${a.status}`).join(', ')}\n` +
            `Databases: ${status.databases.map((d) => `${d.name}:${d.status}`).join(', ')}`
        );
      }

      console.log(
        `Service status: ${status.status} - waiting for healthy state... (${Math.floor((Date.now() - startTime) / 1000)}s elapsed)`
      );

      await this.sleep(pollIntervalMs);
    }

    throw new Error(`Timeout waiting for service to become healthy after ${timeoutMs / 1000}s`);
  }

  /**
   * Utility: Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Test connection to Coolify instance
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      await this.listProjects();
      return { success: true, message: 'Successfully connected to Coolify' };
    } catch (error: any) {
      return {
        success: false,
        message: `Failed to connect: ${error.message}`,
      };
    }
  }
}
