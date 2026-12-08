import { DATABASE, type Database, type Executor } from '@estrella/api/db';
import type { ActorType } from '@estrella/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { auditEvents } from '../../schema';

export interface AuditActor {
  type: ActorType;
  /** Null cuando el actor es el sistema. */
  accountId: string | null;
}

export interface AuditEntry {
  actor: AuditActor;
  /** `created`, `updated`, `deactivated`, `refund_registered`, `totp_reset`… */
  action: string;
  entityType: string;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
}

/** Solo los campos que cambiaron: `{ campo: { before, after } }`. Null si no cambió nada. */
export function auditChanges(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): Record<string, { before: unknown; after: unknown }> | null {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changes: Record<string, { before: unknown; after: unknown }> = {};
  for (const key of [...keys].sort()) {
    const previous = before?.[key] ?? null;
    const next = after?.[key] ?? null;
    if (JSON.stringify(previous) !== JSON.stringify(next))
      changes[key] = { before: previous, after: next };
  }
  return Object.keys(changes).length ? changes : null;
}

/** Auditoría transversal (R-AUDIT-01, D10 del 04). Se escribe en la misma transacción que el cambio. */
@Injectable()
export class AuditService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async record(entry: AuditEntry, executor: Executor = this.db): Promise<void> {
    await executor.insert(auditEvents).values({
      actorType: entry.actor.type,
      actorAccountId: entry.actor.accountId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      changes: auditChanges(entry.before, entry.after),
      ip: entry.ip ?? null,
    });
  }
}
