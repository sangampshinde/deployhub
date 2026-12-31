import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDeploymentsTable1798682626968 implements MigrationInterface {
    name = 'AddDeploymentsTable1798682626968'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."deployments_environment_enum" AS ENUM('development', 'staging', 'production')`);
        await queryRunner.query(`CREATE TYPE "public"."deployments_status_enum" AS ENUM('pending', 'in_progress', 'succeeded', 'failed', 'rolled_back')`);
        await queryRunner.query(`CREATE TABLE "deployments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "triggered_by_id" uuid, "version" character varying(120) NOT NULL, "branch" character varying(120) NOT NULL DEFAULT 'main', "git_commit" character varying(64), "environment" "public"."deployments_environment_enum" NOT NULL DEFAULT 'staging', "status" "public"."deployments_status_enum" NOT NULL DEFAULT 'pending', "logs" text, "started_at" TIMESTAMP, "finished_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1e5627acb3c950deb83fe98fc48" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "deployments" ADD CONSTRAINT "FK_9d722fa4ca47c10eff7c6f79e7c" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "deployments" ADD CONSTRAINT "FK_5dca793a27a34cbbe78eb1544c1" FOREIGN KEY ("triggered_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "deployments" DROP CONSTRAINT "FK_5dca793a27a34cbbe78eb1544c1"`);
        await queryRunner.query(`ALTER TABLE "deployments" DROP CONSTRAINT "FK_9d722fa4ca47c10eff7c6f79e7c"`);
        await queryRunner.query(`DROP TABLE "deployments"`);
        await queryRunner.query(`DROP TYPE "public"."deployments_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."deployments_environment_enum"`);
    }

}
