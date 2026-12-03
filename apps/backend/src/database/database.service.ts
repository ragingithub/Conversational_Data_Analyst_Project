import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  public readonly pool: Pool;
  public readonly readOnlyPool: Pool;
  public readonly db: NodePgDatabase<typeof schema>;
  public readonly readOnlyDb: NodePgDatabase<typeof schema>;
  public readonly usesDedicatedReadOnlyRole: boolean;

  constructor(private readonly configService: ConfigService) {
    const primaryUrl = this.configService.get<string>('DATABASE_URL');
    const readOnlyUrl = this.configService.get<string>('READONLY_DATABASE_URL');

    this.pool = new Pool({
      connectionString: primaryUrl,
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    this.usesDedicatedReadOnlyRole = Boolean(
      readOnlyUrl && readOnlyUrl.trim().length > 0 && readOnlyUrl !== primaryUrl,
    );

    this.readOnlyPool = this.usesDedicatedReadOnlyRole
      ? new Pool({
          connectionString: readOnlyUrl,
          max: 15,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        })
      : this.pool;

    this.db = drizzle(this.pool, { schema });
    this.readOnlyDb = drizzle(this.readOnlyPool, { schema });

    this.pool.on('error', (err) => {
      this.logger.error({ err: err.message }, 'Unexpected PostgreSQL pool error');
    });

    if (this.usesDedicatedReadOnlyRole) {
      this.readOnlyPool.on('error', (err) => {
        this.logger.error({ err: err.message }, 'Unexpected read-only PostgreSQL pool error');
      });
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
    if (this.usesDedicatedReadOnlyRole) {
      await this.readOnlyPool.end();
    }
  }
}
