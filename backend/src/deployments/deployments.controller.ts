import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../auth/current-user.decorator.js';
import { ApplicationEnvironment } from '../applications/entities/application.entity.js';
import { DeploymentsService } from './deployments.service.js';
import { CreateDeploymentDto } from './dto/create-deployment.dto.js';
import { UpdateDeploymentStatusDto } from './dto/update-deployment-status.dto.js';
import { DeploymentStatus } from './entities/deployment.entity.js';

@Controller()
@UseGuards(JwtAuthGuard)
export class DeploymentsController {
  constructor(private readonly deploymentsService: DeploymentsService) {}

  @Post('applications/:appId/deployments')
  trigger(
    @CurrentUser() user: AuthenticatedUser,
    @Param('appId', ParseUUIDPipe) appId: string,
    @Body() dto: CreateDeploymentDto,
  ) {
    return this.deploymentsService.trigger(appId, user.userId, dto);
  }

  @Get('applications/:appId/deployments')
  findForApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('appId', ParseUUIDPipe) appId: string,
  ) {
    return this.deploymentsService.findForApplication(appId, user.userId);
  }

  @Post('applications/:appId/promote')
  promote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('appId', ParseUUIDPipe) appId: string,
  ) {
    return this.deploymentsService.promoteStagingToProduction(
      appId,
      user.userId,
    );
  }

  @Get('deployments')
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query('environment') environment?: ApplicationEnvironment,
    @Query('status') status?: DeploymentStatus,
  ) {
    return this.deploymentsService.findAllForUser(user.userId, {
      environment,
      status,
    });
  }

  @Get('deployments/:id')
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.deploymentsService.findOneForUser(id, user.userId);
  }

  @Patch('deployments/:id/status')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeploymentStatusDto,
  ) {
    return this.deploymentsService.updateStatus(id, user.userId, dto);
  }

  @Post('deployments/:id/rollback')
  rollback(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.deploymentsService.rollback(id, user.userId);
  }
}
