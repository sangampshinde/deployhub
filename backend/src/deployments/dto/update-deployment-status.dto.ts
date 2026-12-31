import { IsEnum, IsOptional, IsString } from 'class-validator';
import { DeploymentStatus } from '../entities/deployment.entity.js';

export class UpdateDeploymentStatusDto {
  @IsEnum(DeploymentStatus)
  status: DeploymentStatus;

  @IsOptional()
  @IsString()
  logs?: string;
}
