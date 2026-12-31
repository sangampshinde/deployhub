# AWS Deployment Guide (Docker + ECR + EC2 + RDS)

DeployHub uses a two-environment CI/CD pipeline (`staging` → `production`) powered by GitHub Actions, Amazon ECR, Docker Compose, and AWS EC2 (with Amazon RDS PostgreSQL recommended for production).

## 1. Create Amazon ECR Repositories

```bash
export AWS_REGION=ap-south-1

aws ecr create-repository --repository-name deployhub-backend --region $AWS_REGION
aws ecr create-repository --repository-name deployhub-frontend --region $AWS_REGION
```

## 2. Configure GitHub OIDC Role in AWS IAM

1. Add GitHub's OIDC provider (`https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`) in IAM.
2. Create an IAM role (`deployhub-github-actions`) trusting `repo:<YOUR_ORG>/deployhub:*`.
3. Attach policies allowing:
   - ECR push/pull (`ecr:GetAuthorizationToken`, `ecr:BatchCheckLayerAvailability`, `ecr:CompleteLayerUpload`, `ecr:InitiateLayerUpload`, `ecr:PutImage`, `ecr:UploadLayerPart`).
   - Auto-shutdown / power control (`ec2:StartInstances`, `ec2:StopInstances`, `ec2:DescribeInstances`, and optionally `rds:StartDBInstance`, `rds:StopDBInstance`, `rds:DescribeDBInstances`).

## 3. Provision EC2 Instances (Staging & Production)

- Launch Ubuntu 22.04/24.04 EC2 instances (`t3.small` or `t3.micro` for low cost / free-tier testing).
- Security group rules:
  - Inbound `22` (SSH — restrict to your IP / CI runner)
  - Inbound `80` / `443` (HTTP/HTTPS)
- Install Docker, Docker Compose plugin, and AWS CLI on each instance.
- Attach an IAM Instance Profile with `AmazonEC2ContainerRegistryReadOnly` so EC2 can pull images from ECR.
- Create `/opt/deployhub/docker/` and copy `docker/docker-compose.staging.yml` (on staging) or `docker/docker-compose.prod.yml` (on production).
- Create `.env.staging` (on staging) or `.env.prod` (on production) with your DB credentials, `JWT_SECRET`, `CORS_ORIGIN`, `ECR_BACKEND_REPO`, and `ECR_FRONTEND_REPO`.

For **production**, create an Amazon RDS PostgreSQL 16 instance in the same VPC and set `DB_HOST` in `.env.prod` to the RDS endpoint.

## 4. Configure GitHub Environments, Variables & Secrets

In **GitHub Repo → Settings → Environments**, create `staging` and `production` (enable **Required reviewers** on `production` for an approval gate).

Add repository variable:
- `AWS_REGION` (e.g. `ap-south-1`)

Add environment secrets to both `staging` and `production`:
- `AWS_ROLE_ARN` — ARN of the GitHub OIDC IAM role
- `AWS_ACCOUNT_ID` — 12-digit AWS account ID
- `EC2_HOST` — Public IP or DNS name of the target EC2 instance
- `EC2_USER` — SSH user (e.g. `ubuntu`)
- `EC2_SSH_KEY` — Private SSH key for deployment
- `EC2_INSTANCE_ID` — EC2 instance ID (e.g. `i-0abc123456789def0`) used by auto-shutdown
- `RDS_INSTANCE_ID` *(optional, production)* — RDS DB identifier for auto-shutdown

## 5. Pipeline Flow

- **Pull Request / Push**: `ci.yml` runs lint, backend build, Vitest unit tests, frontend build, and verifies Docker builds.
- **Push to `staging`**: `deploy-staging.yml` builds & pushes images tagged `staging-<sha>`, pulls them on staging EC2, runs TypeORM migrations automatically on backend startup, and restarts containers.
- **Push to `main`**: `deploy-production.yml` waits for `production` environment approval (if enabled), builds & pushes `prod-<sha>`, deploys to production EC2, runs migrations, and verifies `GET /api/health`.

## 6. Auto-Shutdown & Zero-Surprise Billing

[aws-power-schedule.yml](../.github/workflows/aws-power-schedule.yml) automatically shuts down the `staging` EC2 (and optional RDS) **every night at 22:00 IST (16:30 UTC)** and gives you manual `start` / `stop` / `status` controls under **GitHub Actions → AWS Auto Shutdown / Power Control → Run workflow**.

> **Note:** AWS automatically restarts a stopped RDS instance after 7 days. For staging, using Postgres inside Docker (already configured in `docker-compose.staging.yml`) avoids RDS charges completely.

### Extra Cost-Safety Checklist
1. **Set an AWS Budget alert** (Billing → Budgets → Zero-spend or \$5 monthly budget) so you get an email before charges build up.
2. **Avoid NAT Gateways & Load Balancers** for dev/demo environments (they bill hourly even with zero traffic).
3. **Delete unattached Elastic IPs** — AWS charges for idle Elastic IPs that are not attached to a running instance.
4. **Use ECR lifecycle policies** to keep only the last 5–10 Docker images.
5. **Tear down completely when done**: terminate unused EC2/RDS instances and delete their EBS volumes and snapshots.

## 7. Rollback

Trigger **Actions → Deploy to AWS Production → Run workflow** and pass a previous `image_tag` (e.g. `prod-a1b2c3d`) to roll back instantly without rebuilding.
