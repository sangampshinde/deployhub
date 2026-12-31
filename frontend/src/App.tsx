import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Box,
  CheckCircle2,
  GitBranch,
  LogOut,
  Plus,
  Rocket,
  RotateCcw,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from '@/api';
import type { Application, Deployment, Environment, User } from '@/types';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

function statusBadgeVariant(status: Deployment['status']) {
  if (status === 'succeeded') return 'default';
  if (status === 'in_progress' || status === 'pending') return 'outline';
  if (status === 'failed') return 'dashed';
  return 'secondary';
}

function envBadgeVariant(env: Environment) {
  if (env === 'production') return 'default';
  if (env === 'staging') return 'secondary';
  return 'outline';
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });

  const [applications, setApplications] = useState<Application[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [envFilter, setEnvFilter] = useState<Environment | ''>('');

  const [appForm, setAppForm] = useState({
    name: '',
    description: '',
    repositoryUrl: '',
    environment: 'staging' as Environment,
  });

  const [deployForm, setDeployForm] = useState({
    applicationId: '',
    version: 'v1.0.0',
    branch: 'staging',
    environment: 'staging' as Environment,
  });

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspace = useCallback(
    async (selectedEnv: Environment | '' = envFilter) => {
      const [apps, deps] = await Promise.all([
        api.listApplications(selectedEnv || undefined),
        api.listDeployments(selectedEnv ? { environment: selectedEnv } : undefined),
      ]);
      setApplications(apps);
      setDeployments(deps);
      setDeployForm((prev) => ({
        ...prev,
        applicationId:
          prev.applicationId && apps.some((a) => a.id === prev.applicationId)
            ? prev.applicationId
            : (apps[0]?.id ?? ''),
      }));
    },
    [envFilter],
  );

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }

    api
      .me()
      .then(async (profile) => {
        setUser(profile);
        await loadWorkspace('');
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response =
        authMode === 'register'
          ? await api.register(authForm)
          : await api.login({ email: authForm.email, password: authForm.password });
      setStoredToken(response.accessToken);
      setUser(response.user);
      setAuthForm({ name: '', email: '', password: '' });
      await loadWorkspace('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setApplications([]);
    setDeployments([]);
    setError(null);
    setNotice(null);
  }

  async function handleCreateApp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const created = await api.createApplication({
        name: appForm.name,
        description: appForm.description || undefined,
        repositoryUrl: appForm.repositoryUrl,
        environment: appForm.environment,
      });
      setAppForm({
        name: '',
        description: '',
        repositoryUrl: '',
        environment: 'staging',
      });
      setNotice(`Created application "${created.name}".`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create application');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteApp(app: Application) {
    setError(null);
    setNotice(null);
    try {
      await api.deleteApplication(app.id);
      setNotice(`Deleted application "${app.name}".`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete application');
    }
  }

  async function handleTriggerDeploy(e: FormEvent) {
    e.preventDefault();
    if (!deployForm.applicationId) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const created = await api.triggerDeployment(deployForm.applicationId, {
        version: deployForm.version,
        branch: deployForm.branch,
        environment: deployForm.environment,
      });
      setNotice(`Triggered ${created.environment} deployment ${created.version}.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to trigger deployment');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(id: string, status: Deployment['status']) {
    setError(null);
    setNotice(null);
    try {
      await api.updateDeploymentStatus(id, status);
      setNotice(`Deployment marked as ${status}.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  async function handlePromote(app: Application) {
    setError(null);
    setNotice(null);
    try {
      const prod = await api.promoteStagingToProduction(app.id);
      setNotice(`Promoted "${app.name}" (${prod.version}) from staging to production.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to promote deployment');
    }
  }

  async function handleRollback(dep: Deployment) {
    setError(null);
    setNotice(null);
    try {
      const rolled = await api.rollbackDeployment(dep.id);
      setNotice(`Rolled back to version ${rolled.version}.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback failed');
    }
  }

  async function handleEnvFilterChange(value: Environment | '') {
    setEnvFilter(value);
    try {
      await loadWorkspace(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh data');
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading DeployHub...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <Card className="w-full max-w-md border-zinc-200 bg-white">
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-md bg-zinc-950 text-white flex items-center justify-center">
                <Box className="h-4 w-4" />
              </div>
              <CardTitle className="text-xl">DeployHub</CardTitle>
            </div>
            <CardDescription>
              Containerized deployment management for staging and production on AWS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && <Alert variant="strong">{error}</Alert>}

            <form className="space-y-3.5" onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name">Name</Label>
                  <Input
                    id="auth-name"
                    required
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    placeholder="Ada Lovelace"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="auth-email">Email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="you@company.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
              <Button className="w-full" type="submit" disabled={submitting}>
                {submitting
                  ? 'Please wait...'
                  : authMode === 'register'
                    ? 'Create account'
                    : 'Sign in'}
              </Button>
            </form>

            <Separator />

            <p className="text-xs text-muted-foreground text-center">
              {authMode === 'login' ? (
                <>
                  Need an account?{' '}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs font-semibold"
                    onClick={() => {
                      setAuthMode('register');
                      setError(null);
                    }}
                  >
                    Register
                  </Button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs font-semibold"
                    onClick={() => {
                      setAuthMode('login');
                      setError(null);
                    }}
                  >
                    Sign in
                  </Button>
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const succeededCount = deployments.filter((d) => d.status === 'succeeded').length;
  const stagingCount = deployments.filter((d) => d.environment === 'staging').length;
  const prodCount = deployments.filter((d) => d.environment === 'production').length;
  const successRate =
    deployments.length > 0 ? Math.round((succeededCount / deployments.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="sticky top-0 z-10 border-b border-border bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-md bg-zinc-950 text-white flex items-center justify-center">
              <Box className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-none">DeployHub</h1>
              <p className="text-xs text-muted-foreground mt-1">
                Staging &amp; Production CI/CD Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Select
              aria-label="Filter environment"
              className="w-44"
              value={envFilter}
              onChange={(e) => handleEnvFilterChange(e.target.value as Environment | '')}
            >
              <option value="">All environments</option>
              <option value="development">Development</option>
              <option value="staging">Staging</option>
              <option value="production">Production</option>
            </Select>
            <span className="hidden sm:inline text-xs text-muted-foreground border-l border-border pl-3">
              {user.email}
            </span>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {error && <Alert variant="strong">{error}</Alert>}
        {notice && <Alert>{notice}</Alert>}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-wider">
                Applications
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight">{applications.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-wider">
                Staging Deploys
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight">{stagingCount}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-wider">
                Production Deploys
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight">{prodCount}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-wider">
                Success Rate
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight">{successRate}%</div>
            </CardContent>
          </Card>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Applications</CardTitle>
              <CardDescription>
                Register services and promote verified staging releases to production.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form className="space-y-3" onSubmit={handleCreateApp}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="app-name">Name</Label>
                    <Input
                      id="app-name"
                      required
                      value={appForm.name}
                      onChange={(e) => setAppForm({ ...appForm, name: e.target.value })}
                      placeholder="billing-api"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="app-env">Environment</Label>
                    <Select
                      id="app-env"
                      value={appForm.environment}
                      onChange={(e) =>
                        setAppForm({
                          ...appForm,
                          environment: e.target.value as Environment,
                        })
                      }
                    >
                      <option value="development">Development</option>
                      <option value="staging">Staging</option>
                      <option value="production">Production</option>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="app-repo">Repository URL</Label>
                  <Input
                    id="app-repo"
                    required
                    type="url"
                    value={appForm.repositoryUrl}
                    onChange={(e) =>
                      setAppForm({ ...appForm, repositoryUrl: e.target.value })
                    }
                    placeholder="https://github.com/org/repo"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="app-desc">Description</Label>
                  <Input
                    id="app-desc"
                    value={appForm.description}
                    onChange={(e) =>
                      setAppForm({ ...appForm, description: e.target.value })
                    }
                    placeholder="Containerized service deployed on AWS"
                  />
                </div>

                <Button className="w-full" type="submit" disabled={submitting}>
                  <Plus className="h-4 w-4" />
                  Add application
                </Button>
              </form>

              <Separator />

              {applications.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-300 py-8 px-4 text-center text-sm text-muted-foreground">
                  No applications yet. Add one above to get started.
                </div>
              ) : (
                <div className="space-y-3">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-lg border border-border bg-zinc-50/70 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm">{app.name}</div>
                          <div className="text-xs text-muted-foreground truncate mt-0.5">
                            {app.repositoryUrl}
                          </div>
                          {app.description && (
                            <div className="text-xs text-muted-foreground mt-1">
                              {app.description}
                            </div>
                          )}
                        </div>
                        <Badge variant={envBadgeVariant(app.environment)}>
                          {app.environment}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => handlePromote(app)}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Promote to Prod
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteApp(app)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Deployments</CardTitle>
              <CardDescription>
                Trigger rollouts, inspect container logs, and rollback releases.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form className="space-y-3" onSubmit={handleTriggerDeploy}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="dep-app">Application</Label>
                    <Select
                      id="dep-app"
                      required
                      value={deployForm.applicationId}
                      onChange={(e) =>
                        setDeployForm({ ...deployForm, applicationId: e.target.value })
                      }
                    >
                      <option value="" disabled>
                        Select application
                      </option>
                      {applications.map((app) => (
                        <option key={app.id} value={app.id}>
                          {app.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dep-env">Environment</Label>
                    <Select
                      id="dep-env"
                      value={deployForm.environment}
                      onChange={(e) =>
                        setDeployForm({
                          ...deployForm,
                          environment: e.target.value as Environment,
                          branch: e.target.value === 'staging' ? 'staging' : 'main',
                        })
                      }
                    >
                      <option value="staging">Staging</option>
                      <option value="production">Production</option>
                      <option value="development">Development</option>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="dep-version">Version / Image tag</Label>
                    <Input
                      id="dep-version"
                      required
                      value={deployForm.version}
                      onChange={(e) =>
                        setDeployForm({ ...deployForm, version: e.target.value })
                      }
                      placeholder="v1.0.0"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dep-branch">Branch</Label>
                    <Input
                      id="dep-branch"
                      value={deployForm.branch}
                      onChange={(e) =>
                        setDeployForm({ ...deployForm, branch: e.target.value })
                      }
                      placeholder="staging"
                    />
                  </div>
                </div>

                <Button
                  className="w-full"
                  type="submit"
                  disabled={submitting || !deployForm.applicationId}
                >
                  <Rocket className="h-4 w-4" />
                  Trigger deployment
                </Button>
              </form>

              <Separator />

              {deployments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-300 py-8 px-4 text-center text-sm text-muted-foreground">
                  No deployments yet. Trigger your first rollout above.
                </div>
              ) : (
                <div className="space-y-3">
                  {deployments.map((dep) => (
                    <div
                      key={dep.id}
                      className="rounded-lg border border-border bg-white p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="font-semibold text-sm flex items-center gap-2">
                            <span>{dep.application?.name ?? 'App'}</span>
                            <span className="text-muted-foreground font-normal">/</span>
                            <span className="font-mono text-xs">{dep.version}</span>
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
                            <GitBranch className="h-3 w-3" />
                            <span>{dep.branch}</span>
                            <span>·</span>
                            <span>{new Date(dep.createdAt).toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={envBadgeVariant(dep.environment)}>
                            {dep.environment}
                          </Badge>
                          <Badge variant={statusBadgeVariant(dep.status)}>
                            {dep.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>

                      {dep.logs && (
                        <div className="rounded-md bg-zinc-950 text-zinc-100 p-3 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400">
                            <Terminal className="h-3 w-3" />
                            <span>Deployment logs</span>
                          </div>
                          <pre className="font-mono text-xs whitespace-pre-wrap max-h-36 overflow-auto leading-relaxed">
                            {dep.logs}
                          </pre>
                        </div>
                      )}

                      <div className="flex items-center gap-2 flex-wrap">
                        {dep.status === 'in_progress' && (
                          <>
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleStatusUpdate(dep.id, 'succeeded')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark succeeded
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusUpdate(dep.id, 'failed')}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Mark failed
                            </Button>
                          </>
                        )}
                        {dep.status === 'succeeded' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRollback(dep)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Rollback
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
