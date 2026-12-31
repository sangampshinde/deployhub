import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { Application } from '../applications/entities/application.entity.js';
import { Deployment } from '../deployments/entities/deployment.entity.js';
import 'dotenv/config';

const isCompiled = import.meta.url.endsWith('.js');

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [User, Application, Deployment],
  migrations: [
    isCompiled
      ? 'dist/database/migrations/*.js'
      : 'src/database/migrations/*.ts',
  ],
  synchronize: false,
});
