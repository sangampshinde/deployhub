import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationsService } from '../applications/applications.service.js';
import { ApplicationEnvironment } from '../applications/entities/application.entity.js';
import { Deployment, DeploymentStatus } from './entities/deployment.entity.js';
import { CreateDeploymentDto } from './dto/create-deployment.dto.js';
import { UpdateDeploymentStatusDto } from './dto/update-deployment-status.dto.js';

@Injectable()
export class DeploymentsService {
  constructor(
    @InjectRepository(Deployment)
    private readonly deploymentsRepository: Repository<Deployment>,
    private readonly applicationsService: ApplicationsService,
  ) {}

  async trigger(
    appId: string,
    userId: string,
    dto: CreateDeploymentDto,
  ): Promise<Deployment> {
    const application = await this.applicationsService.findOneForUser(appId, userId);
    const now = new Date();
    const environment = dto.environment ?? application.environment;
    const branch = dto.branch ?? (environment === ApplicationEnvironment.STAGING ? 'staging' : 'main');

    const logLines = [
      `[${now.toISOString()}] Deployment triggered for ${application.name} (${environment})`,
      `[${now.toISOString()}] Version: ${dto.version} | Branch: ${branch}${dto.gitCommit ? ` | Commit: ${dto.gitCommit}` : ''}`,
      dto.logs ? dto.logs : `[${now.toISOString()}] Queued image build & container rollout`,
    ];

    const deployment = this.deploymentsRepository.create({
      applicationId: application.id,
      triggeredById: userId,
      version: dto.version,
      branch,
      gitCommit: dto.gitCommit ?? null,
      environment,
      status: DeploymentStatus.IN_PROGRESS,
      logs: logLines.join('\n'),
      startedAt: now,
      finishedAt: null,
    });

    return this.deploymentsRepository.save(deployment);
  }

  async findForApplication(appId: string, userId: string): Promise<Deployment[]> {
    await this.applicationsService.findOneForUser(appId, userId);
    return this.deploymentsRepository.find({
      where: { applicationId: appId },
      relations: { application: true },
      order: { createdAt: 'DESC' },
    });
  }

  async findAllForUser(
    userId: string,
    filters: { environment?: ApplicationEnvironment; status?: DeploymentStatus },
  ): Promise<Deployment[]> {
    const qb = this.deploymentsRepository
      .createQueryBuilder('deployment')
      .innerJoinAndSelect('deployment.application', 'application')
      .where('application.userId = :userId', { userId })
      .orderBy('deployment.createdAt', 'DESC');

    if (filters.environment) {
      qb.andWhere('deployment.environment = :environment', {
        environment: filters.environment,
      });
    }

    if (filters.status) {
      qb.andWhere('deployment.status = :status', { status: filters.status });
    }

    return qb.getMany();
  }

  async findOneForUser(id: string, userId: string): Promise<Deployment> {
    const deployment = await this.deploymentsRepository.findOne({
      where: { id, application: { userId } },
      relations: { application: true },
    });
    if (!deployment) {
      throw new NotFoundException('Deployment not found');
    }
    return deployment;
  }

  async updateStatus(
    id: string,
    userId: string,
    dto: UpdateDeploymentStatusDto,
  ): Promise<Deployment> {
    const deployment = await this.findOneForUser(id, userId);
    const now = new Date();
    deployment.status = dto.status;

    const statusLine = `[${now.toISOString()}] Status updated to ${dto.status}`;
    deployment.logs = [deployment.logs, statusLine, dto.logs]
      .filter(Boolean)
      .join('\n');

    if (
      dto.status === DeploymentStatus.SUCCEEDED ||
      dto.status === DeploymentStatus.FAILED ||
      dto.status === DeploymentStatus.ROLLED_BACK
    ) {
      deployment.finishedAt = now;
    }

    return this.deploymentsRepository.save(deployment);
  }

  async rollback(id: string, userId: string): Promise<Deployment> {
    const target = await this.findOneForUser(id, userId);
    if (target.status !== DeploymentStatus.SUCCEEDED) {
      throw new BadRequestException(
        'Only a succeeded deployment can be used as a rollback target',
      );
    }

    const now = new Date();
    const rollbackDeployment = this.deploymentsRepository.create({
      applicationId: target.applicationId,
      triggeredById: userId,
      version: target.version,
      branch: target.branch,
      gitCommit: target.gitCommit,
      environment: target.environment,
      status: DeploymentStatus.SUCCEEDED,
      logs: [
        `[${now.toISOString()}] Rollback initiated to version ${target.version} (from deployment ${target.id})`,
        `[${now.toISOString()}] Restored container image and verified health check`,
      ].join('\n'),
      startedAt: now,
      finishedAt: now,
    });

    target.status = DeploymentStatus.ROLLED_BACK;
    target.logs = [
      target.logs,
      `[${now.toISOString()}] Rolled back via deployment of ${target.version}`,
    ]
      .filter(Boolean)
      .join('\n');

    await this.deploymentsRepository.save(target);
    return this.deploymentsRepository.save(rollbackDeployment);
  }

  async promoteStagingToProduction(
    appId: string,
    userId: string,
  ): Promise<Deployment> {
    const application = await this.applicationsService.findOneForUser(appId, userId);
    const latestStaging = await this.deploymentsRepository.findOne({
      where: {
        applicationId: application.id,
        environment: ApplicationEnvironment.STAGING,
        status: DeploymentStatus.SUCCEEDED,
      },
      order: { createdAt: 'DESC' },
    });

    if (!latestStaging) {
      throw new BadRequestException(
        'No succeeded staging deployment found to promote to production',
      );
    }

    const now = new Date();
    const productionDeployment = this.deploymentsRepository.create({
      applicationId: application.id,
      triggeredById: userId,
      version: latestStaging.version,
      branch: latestStaging.branch,
      gitCommit: latestStaging.gitCommit,
      environment: ApplicationEnvironment.PRODUCTION,
      status: DeploymentStatus.SUCCEEDED,
      logs: [
        `[${now.toISOString()}] Promoted version ${latestStaging.version} from staging (${latestStaging.id}) to production`,
        `[${now.toISOString()}] Production rollout completed for ${application.name}`,
      ].join('\n'),
      startedAt: now,
      finishedAt: now,
    });

    return this.deploymentsRepository.save(productionDeployment);
  }
}
