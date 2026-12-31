import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsService } from './applications.service.js';
import {
  Application,
  ApplicationEnvironment,
} from './entities/application.entity.js';

describe('ApplicationsService', () => {
  let repo: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };
  let service: ApplicationsService;

  beforeEach(() => {
    repo = {
      create: vi.fn((data) => ({ id: 'app-1', ...data })),
      save: vi.fn(async (data) => data),
      find: vi.fn(),
      findOne: vi.fn(),
      remove: vi.fn(async () => undefined),
    };
    service = new ApplicationsService(repo as unknown as Repository<Application>);
  });

  it('creates an application scoped to the user', async () => {
    const app = await service.create('user-1', {
      name: 'deployhub-api',
      repositoryUrl: 'https://github.com/org/deployhub',
      environment: ApplicationEnvironment.STAGING,
    });

    expect(app.userId).toBe('user-1');
    expect(app.environment).toBe(ApplicationEnvironment.STAGING);
    expect(repo.save).toHaveBeenCalledOnce();
  });

  it('throws NotFoundException when app does not exist for user', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.findOneForUser('missing', 'user-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('removes an existing application', async () => {
    repo.findOne.mockResolvedValue({ id: 'app-1', userId: 'user-1' });

    const res = await service.remove('app-1', 'user-1');
    expect(res).toEqual({ deleted: true, id: 'app-1' });
    expect(repo.remove).toHaveBeenCalledOnce();
  });
});
