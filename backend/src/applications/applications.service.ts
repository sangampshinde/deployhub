import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Application,
  ApplicationEnvironment,
} from './entities/application.entity.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationDto } from './dto/update-application.dto.js';

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application)
    private readonly applicationsRepository: Repository<Application>,
  ) {}

  create(userId: string, dto: CreateApplicationDto): Promise<Application> {
    const application = this.applicationsRepository.create({
      ...dto,
      userId,
    });
    return this.applicationsRepository.save(application);
  }

  findAllForUser(
    userId: string,
    environment?: ApplicationEnvironment,
  ): Promise<Application[]> {
    const where = environment ? { userId, environment } : { userId };
    return this.applicationsRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findOneForUser(id: string, userId: string): Promise<Application> {
    const application = await this.applicationsRepository.findOne({
      where: { id, userId },
    });
    if (!application) {
      throw new NotFoundException('Application not found');
    }
    return application;
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateApplicationDto,
  ): Promise<Application> {
    const application = await this.findOneForUser(id, userId);
    Object.assign(application, dto);
    return this.applicationsRepository.save(application);
  }

  async remove(id: string, userId: string): Promise<{ deleted: true; id: string }> {
    const application = await this.findOneForUser(id, userId);
    await this.applicationsRepository.remove(application);
    return { deleted: true, id };
  }
}
