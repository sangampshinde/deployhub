import type {
  Application,
  AuthResponse,
  Deployment,
  DeploymentStatus,
  Environment,
  User,
} from './types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'deployhub_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (Array.isArray(body.message)) {
        message = body.message.join(', ');
      } else if (body.message) {
        message = body.message;
      }
    } catch {
      // ignore non-json error response
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  register(payload: { name: string; email: string; password: string }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  me() {
    return request<User>('/users/me');
  },
  listApplications(environment?: Environment) {
    const query = environment ? `?environment=${environment}` : '';
    return request<Application[]>(`/applications${query}`);
  },
  createApplication(payload: {
    name: string;
    description?: string;
    repositoryUrl: string;
    environment: Environment;
  }) {
    return request<Application>('/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  deleteApplication(id: string) {
    return request<{ deleted: true; id: string }>(`/applications/${id}`, {
      method: 'DELETE',
    });
  },
  listDeployments(filters?: { environment?: Environment; status?: DeploymentStatus }) {
    const params = new URLSearchParams();
    if (filters?.environment) params.set('environment', filters.environment);
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<Deployment[]>(`/deployments${qs}`);
  },
  triggerDeployment(
    appId: string,
    payload: {
      version: string;
      branch?: string;
      gitCommit?: string;
      environment: Environment;
    },
  ) {
    return request<Deployment>(`/applications/${appId}/deployments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateDeploymentStatus(id: string, status: DeploymentStatus, logs?: string) {
    return request<Deployment>(`/deployments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, logs }),
    });
  },
  promoteStagingToProduction(appId: string) {
    return request<Deployment>(`/applications/${appId}/promote`, {
      method: 'POST',
    });
  },
  rollbackDeployment(id: string) {
    return request<Deployment>(`/deployments/${id}/rollback`, {
      method: 'POST',
    });
  },
};
