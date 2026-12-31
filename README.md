# DeployHub

A containerized deployment management platform with **staging & production** environments, automated **CI/CD using GitHub Actions**, **Docker**, and **AWS** (ECR + EC2 + RDS).

## Features

- **Authentication**: Register/login with bcrypt-hashed passwords and JWT bearer auth (`POST /auth/register`, `POST /auth/login`, `GET /users/me`).
- **Applications**: Full CRUD for user-owned applications with `development`, `staging`, and `production` environments.
- **Deployments & Promotion**: Trigger deployments with version/branch/logs, update status, roll back to any succeeded release, and **promote staging → production**.
- **Dashboard UI**: React + Vite web console with overview metrics, application management, deployment logs, and one-click promotion/rollback.
- **Dockerized Stack**: Multi-stage Dockerfiles for backend & frontend (Nginx reverse proxy), automatic TypeORM migrations on backend container startup, and Compose files for local, staging, and production.
- **CI/CD & AWS**: GitHub Actions workflows for CI verification, staging deployment, and gated production deployment via Amazon ECR + EC2.

## Project Structure

```text
deployhub/
├── backend/                  # NestJS 12 + TypeORM + PostgreSQL API
│   ├── src/auth/             # JWT auth & guards
│   ├── src/users/            # User entity & profile API
│   ├── src/applications/     # Application CRUD API
│   ├── src/deployments/      # Deployments, logs, rollback & promotion API
│   ├── src/database/         # TypeORM migrations
│   └── Dockerfile            # Multi-stage production image
├── frontend/                 # React + Vite + TypeScript dashboard
│   ├── nginx.conf            # SPA hosting + /api reverse proxy
│   └── Dockerfile            # Multi-stage Nginx image
├── docker/
│   ├── docker-compose.staging.yml
│   └── docker-compose.prod.yml
├── .github/workflows/
│   ├── ci.yml
│   ├── deploy-staging.yml
│   └── deploy-production.yml
├── docs/aws-deployment.md    # Step-by-step AWS setup guide
└── docker-compose.yml        # Full local stack
```

## Quick Start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:8080`
- Backend API: `http://localhost:3000`
- Health check: `http://localhost:3000/health`

## Local Development (without Docker)

**Backend**
```bash
cd backend
cp .env.example .env   # set your PostgreSQL credentials
npm install
npm run migration:run
npm run start:dev
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`. Vite proxies `/api/*` to `http://localhost:3000`.

## Testing & Build

```bash
cd backend && npm run build && npm test && npm run lint
cd frontend && npm run build
```

## AWS Deployment

See [docs/aws-deployment.md](docs/aws-deployment.md) for ECR, IAM OIDC, EC2/RDS setup, GitHub Environments, and rollback instructions.
