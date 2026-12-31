export type Environment = 'development' | 'staging' | 'production';
export type ApplicationStatus = 'active' | 'inactive';
export type DeploymentStatus =
  | 'pending'
  | 'in_progress'
  | 'succeeded'
  | 'failed'
  | 'rolled_back';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Application {
  id: string;
  name: string;
  description: string | null;
  repositoryUrl: string;
  environment: Environment;
  status: ApplicationStatus;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Deployment {
  id: string;
  applicationId: string;
  application?: Application;
  version: string;
  branch: string;
  gitCommit: string | null;
  environment: Environment;
  status: DeploymentStatus;
  logs: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}
