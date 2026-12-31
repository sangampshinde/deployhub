import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApplicationEnvironment } from '../../applications/entities/application.entity.js';

export class CreateDeploymentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  version: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  branch?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  gitCommit?: string;

  @IsOptional()
  @IsEnum(ApplicationEnvironment)
  environment?: ApplicationEnvironment;

  @IsOptional()
  @IsString()
  logs?: string;
}
