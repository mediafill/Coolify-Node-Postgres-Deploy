/**
 * Coolify MCP Server Type Definitions
 */

export interface CoolifyConfig {
  url: string;
  apiKey: string;
}

export interface CoolifyProject {
  id: number;
  uuid: string;
  name: string;
  description?: string;
}

export interface CoolifyServer {
  id: number;
  uuid: string;
  name: string;
  description?: string;
  ip: string;
}

export interface CoolifyDestination {
  id: number;
  uuid: string;
  name: string;
  server_uuid: string;
  network: string;
}

export interface PostgresDatabase {
  id: number;
  uuid: string;
  name: string;
  postgres_user: string;
  postgres_db: string;
  internal_db_url: string;
  status: string;
  project_uuid: string;
  environment_name: string;
}

export interface DockerComposeService {
  id: number;
  uuid: string;
  name: string;
  description?: string;
  status: string;
  domains?: string[];
  project_uuid: string;
  environment_name: string;
  applications?: ServiceApplication[];
  databases?: ServiceDatabase[];
}

export interface ServiceApplication {
  id: number;
  uuid: string;
  name: string;
  status: string;
  fqdn?: string;
}

export interface ServiceDatabase {
  id: number;
  uuid: string;
  name: string;
  status: string;
  internal_db_url?: string;
}

export interface DeploymentResult {
  success: boolean;
  message: string;
  data?: any;
  error?: string;
}

export interface ServiceStatus {
  uuid: string;
  name: string;
  status: string;
  applications: Array<{
    name: string;
    status: string;
    fqdn?: string;
  }>;
  databases: Array<{
    name: string;
    status: string;
    internal_db_url?: string;
  }>;
}

export interface HealthCheckResult {
  healthy: boolean;
  status: string;
  details: {
    service?: string;
    applications?: Array<{ name: string; status: string }>;
    databases?: Array<{ name: string; status: string }>;
  };
  message: string;
}

export interface NodePostgresDeploymentConfig {
  projectName: string;
  projectDescription?: string;
  databaseName: string;
  databaseUser: string;
  databasePassword: string;
  databaseDb: string;
  serviceName: string;
  serviceDescription?: string;
  dockerComposeContent: string;
  serverUuid?: string;
  destinationUuid?: string;
  environmentName?: string;
}

export interface ApiError {
  status: number;
  message: string;
  details?: any;
}
