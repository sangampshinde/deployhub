import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApplicationsService } from '../applications/applications.service.js';
import { ApplicationEnvironment } from '../applications/entities/application.entity.js';
import { DeploymentsService } from './deployments.service.js';
import { Deployment, DeploymentStatus } from './entities/deployment.entity.js';

describe('DeploymentsService', () => {
  let repo: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let appsService: { findOneForUser: ReturnType<typeof vi.fn> };
  let service: DeploymentsService;

  beforeEach(() => {
    repo = {
      create: vi.fn((data) => ({ id: 'dep-new', ...data })),
      save: vi.fn(async (data) => data),
      find: vi.fn(),
      findOne: vi.fn(),
    };
    appsService = {
      findOneForUser: vi.fn().mockResolvedValue({
        id: 'app-1',
        name: 'deployhub-api',
        userId: 'user-1',
        environment: ApplicationEnvironment.STAGING,
      }),
    };
    service = new DeploymentsService(
      repo as unknown as Repository<Deployment>,
      appsService as unknown as ApplicationsService,
    );
  });

  it('triggers a staging deployment with default staging branch', async () => {
    const dep = await service.trigger('app-1', 'user-1', {
      version: 'v1.2.0',
      environment: ApplicationEnvironment.STAGING,
    });

    expect(dep.status).toBe(DeploymentStatus.IN_PROGRESS);
    expect(dep.branch).toBe('staging');
    expect(dep.logs).toContain('v1.2.0');
  });

  it('promotes the latest succeeded staging deployment to production', async () => {
    repo.findOne.mockResolvedValue({
      id: 'dep-stg',
      applicationId: 'app-1',
      version: 'v1.2.0',
      branch: 'staging',
      gitCommit: 'abc1234',
      environment: ApplicationEnvironment.STAGING,
      status: DeploymentStatus.SUCCEEDED,
    });

    const prodDep = await service.promoteStagingToProduction('app-1', 'user-1');

    expect(prodDep.environment).toBe(ApplicationEnvironment.PRODUCTION);
    expect(prodDep.version).toBe('v1.2.0');
    expect(prodDep.status).toBe(DeploymentStatus.SUCCEEDED);
    expect(prodDep.logs).toContain('Promoted version v1.2.0 from staging');
  });

  it('rejects promotion when no succeeded staging deployment exists', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      service.promoteStagingToProduction('app-1', 'user-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects rollback of a non-succeeded deployment', async () => {
    repo.findOne.mockResolvedValue({
      id: 'dep-1',
      status: DeploymentStatus.FAILED,
    });

    await expect(service.rollback('dep-1', 'user-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
