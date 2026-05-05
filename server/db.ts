import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { getEnv } from './env'

export interface AppDatabase {
  audit(action: string, actor: string, detail: string, ticketId?: string): void
  claimTicket(args: {
    assetAddress: null | string
    attendeeWallet: string
    ticketId: string
    txSignature: null | string
  }): TicketRecord
  createAllocation(args: { code: string; eventId: string; seat: string; ticketType: string }): TicketRecord
  listAudit(): AuditRecord[]
  listEvents(): EventRecord[]
  listTickets(): TicketRecord[]
  markCheckedIn(args: { ticketId: string }): TicketRecord
  readTicket(id: string): TicketRecord | undefined
}

export interface AuditRecord {
  action: string
  actor: string
  createdAt: string
  detail: string
  id: number
  ticketId: null | string
}

export interface EventRecord {
  capacity: number
  doorsOpenAt: string
  id: string
  name: string
  venue: string
}

export interface TicketRecord {
  assetAddress: null | string
  attendeeWallet: null | string
  claimedAt: null | string
  code: string
  eventId: string
  id: string
  issuedAt: string
  seat: string
  status: 'allocated' | 'checked_in' | 'claimed'
  ticketType: string
  txSignature: null | string
}

export function createDatabase(
  path = getEnv('TICKETGATE_DB_PATH') ?? resolve(process.cwd(), 'data/ticketgate.sqlite'),
) {
  mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path)
  db.run('pragma journal_mode = WAL')
  db.run(`
    create table if not exists events (
      id text primary key,
      name text not null,
      venue text not null,
      doors_open_at text not null,
      capacity integer not null
    );
    create table if not exists tickets (
      id text primary key,
      event_id text not null references events(id),
      code text not null unique,
      ticket_type text not null,
      seat text not null,
      status text not null,
      attendee_wallet text,
      asset_address text,
      tx_signature text,
      issued_at text not null,
      claimed_at text
    );
    create table if not exists audit_log (
      id integer primary key autoincrement,
      ticket_id text,
      action text not null,
      actor text not null,
      detail text not null,
      created_at text not null
    );
  `)
  seed(db)

  return {
    audit(action, actor, detail, ticketId) {
      db.prepare('insert into audit_log (ticket_id, action, actor, detail, created_at) values (?, ?, ?, ?, ?)').run(
        ticketId ?? null,
        action,
        actor,
        detail,
        new Date().toISOString(),
      )
    },
    claimTicket(args) {
      const now = new Date().toISOString()
      const result = db
        .prepare(
          `update tickets
         set attendee_wallet = ?, asset_address = ?, tx_signature = ?, status = 'claimed', claimed_at = ?
         where id = ? and status = 'allocated'`,
        )
        .run(args.attendeeWallet, args.assetAddress, args.txSignature, now, args.ticketId)
      if (result.changes === 0) {
        throw new Error('Ticket is no longer claimable.')
      }
      const row = readTicket(db, args.ticketId)
      if (!row) throw new Error('Ticket not found.')
      return row
    },
    createAllocation(args) {
      const id = crypto.randomUUID()
      db.prepare(
        `insert into tickets (id, event_id, code, ticket_type, seat, status, issued_at)
         values (?, ?, ?, ?, ?, 'allocated', ?)`,
      ).run(id, args.eventId, args.code, args.ticketType, args.seat, new Date().toISOString())
      const row = readTicket(db, id)
      if (!row) throw new Error('Ticket allocation failed.')
      return row
    },
    listAudit() {
      return db
        .prepare(
          `select id, ticket_id as ticketId, action, actor, detail, created_at as createdAt
           from audit_log order by id desc limit 80`,
        )
        .all() as AuditRecord[]
    },
    listEvents() {
      return db
        .prepare('select id, name, venue, doors_open_at as doorsOpenAt, capacity from events order by doors_open_at')
        .all() as EventRecord[]
    },
    listTickets() {
      return db
        .prepare(
          `select id, event_id as eventId, code, ticket_type as ticketType, seat, status,
            attendee_wallet as attendeeWallet, asset_address as assetAddress, tx_signature as txSignature,
            issued_at as issuedAt, claimed_at as claimedAt
           from tickets order by issued_at desc`,
        )
        .all() as TicketRecord[]
    },
    markCheckedIn(args) {
      const result = db
        .prepare("update tickets set status = 'checked_in' where id = ? and status = 'claimed'")
        .run(args.ticketId)
      if (result.changes === 0) {
        throw new Error('Ticket must be claimed before it can be checked in.')
      }
      const row = readTicket(db, args.ticketId)
      if (!row) throw new Error('Ticket not found.')
      return row
    },
    readTicket(id) {
      return readTicket(db, id)
    },
  } satisfies AppDatabase
}

function readTicket(db: Database, id: string) {
  return db
    .prepare(
      `select id, event_id as eventId, code, ticket_type as ticketType, seat, status,
        attendee_wallet as attendeeWallet, asset_address as assetAddress, tx_signature as txSignature,
        issued_at as issuedAt, claimed_at as claimedAt
       from tickets where id = ?`,
    )
    .get(id) as TicketRecord | undefined
}

function seed(db: Database) {
  db.prepare(
    `insert or ignore into events (id, name, venue, doors_open_at, capacity)
     values ('event-nightshift-078', 'Nightshift 078: TicketGate Launch', 'Colmena Door A', '2026-05-05T20:00:00Z', 420)`,
  ).run()
  const count = db.prepare('select count(*) as count from tickets').get() as { count: number }
  if (count.count > 0) return
  const insert = db.prepare(
    `insert into tickets (id, event_id, code, ticket_type, seat, status, issued_at)
     values (?, 'event-nightshift-078', ?, ?, ?, 'allocated', ?)`,
  )
  const issuedAt = new Date().toISOString()
  for (const [code, type, seat] of [
    ['TG-078-ALPHA', 'Creator pass', 'A-01'],
    ['TG-078-BETA', 'Crew pass', 'Kiosk-02'],
    ['TG-078-GAMMA', 'General entry', 'Floor'],
  ]) {
    insert.run(crypto.randomUUID(), code, type, seat, issuedAt)
  }
}
