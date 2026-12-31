import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import {
  Application,
  ApplicationEnvironment,
} from '../../applications/entities/application.entity.js';
import { User } from '../../users/entities/user.entity.js';

export enum DeploymentStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  ROLLED_BACK = 'rolled_back',
}

@Entity('deployments')
export class Deployment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application: Relation<Application>;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'triggered_by_id' })
  triggeredBy: Relation<User> | null;

  @Column({ name: 'triggered_by_id', type: 'uuid', nullable: true })
  triggeredById: string | null;

  @Column({ type: 'varchar', length: 120 })
  version: string;

  @Column({ type: 'varchar', length: 120, default: 'main' })
  branch: string;

  @Column({ name: 'git_commit', type: 'varchar', length: 64, nullable: true })
  gitCommit: string | null;

  @Column({
    type: 'enum',
    enum: ApplicationEnvironment,
    default: ApplicationEnvironment.STAGING,
  })
  environment: ApplicationEnvironment;

  @Column({
    type: 'enum',
    enum: DeploymentStatus,
    default: DeploymentStatus.PENDING,
  })
  status: DeploymentStatus;

  @Column({ type: 'text', nullable: true })
  logs: string | null;

  @Column({ name: 'started_at', type: 'timestamp', nullable: true })
  startedAt: Date | null;

  @Column({ name: 'finished_at', type: 'timestamp', nullable: true })
  finishedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
