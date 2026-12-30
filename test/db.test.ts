import { eq, sql, TransactionRollbackError } from 'drizzle-orm'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import { readFile } from 'node:fs/promises'
import { afterAll, describe, expect, test } from 'vitest'
import { connect } from '../src/db/client.js'
import * as schema from '../src/db/schema.js'
import { attendance, companies, employees } from '../src/db/schema.js'
import { sampleCompanyName, sampleEmployeeNumbers, seed } from '../src/db/seed.js'

const { db, pool } = connect()

afterAll(async () => {
  await pool.end()
})

// Every test runs in a transaction that is always rolled back: it leaves no row behind for the next one.
async function inRollback(run: (tx: NodePgDatabase) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await run(tx)
      tx.rollback()
    })
  } catch (error) {
    if (!(error instanceof TransactionRollbackError)) throw error
  }
}

async function addCompany(tx: NodePgDatabase) {
  const [company] = await tx.insert(companies).values({ name: 'a made-up company' }).returning()
  return company!.id
}

const record = (companyId: number) => ({
  companyId,
  employeeNumber: '00001',
  workDate: '2026-12-24',
  clockInAt: '2026-12-24T09:00:00+09:00',
  clockOutAt: '2026-12-24T18:30:00+09:00',
  overtimeMinutes: 30,
  sourceUpdatedAt: '2026-12-24T18:35:00+09:00'
})

describe('attendance table', () => {
  test('rejects a second row for the same company, employee number and work date', async () => {
    await inRollback(async (tx) => {
      const companyId = await addCompany(tx)
      await tx.insert(employees).values({ companyId, employeeNumber: '00001' })
      await tx.insert(attendance).values(record(companyId))

      // Only the company, the employee number and the work date are the same: every other value differs.
      const second = {
        ...record(companyId),
        clockInAt: '2026-12-24T10:00:00+09:00',
        clockOutAt: '2026-12-24T19:00:00+09:00',
        overtimeMinutes: 60,
        sourceUpdatedAt: '2026-12-24T19:05:00+09:00'
      }
      await expect(tx.insert(attendance).values(second)).rejects.toMatchObject({
        cause: { code: '23505', constraint: 'attendance_pkey' }
      })
    })
  })

  test('rejects a row of an employee who is not registered', async () => {
    await inRollback(async (tx) => {
      const companyId = await addCompany(tx)

      await expect(tx.insert(attendance).values(record(companyId))).rejects.toMatchObject({
        cause: { code: '23503', constraint: 'attendance_employee_fkey' }
      })
    })
  })
})

describe('employees table', () => {
  test('allows the same employee number in two companies', async () => {
    await inRollback(async (tx) => {
      const first = await addCompany(tx)
      const second = await addCompany(tx)
      await tx.insert(employees).values({ companyId: first, employeeNumber: '00001' })
      await tx.insert(employees).values({ companyId: second, employeeNumber: '00001' })

      const rows = await tx.select().from(employees).where(eq(employees.employeeNumber, '00001'))
      expect(rows.map((row) => row.companyId).sort()).toEqual([first, second].sort())
    })
  })

  test('rejects the same employee number twice in one company', async () => {
    await inRollback(async (tx) => {
      const companyId = await addCompany(tx)
      await tx.insert(employees).values({ companyId, employeeNumber: '00001' })

      await expect(tx.insert(employees).values({ companyId, employeeNumber: '00001' })).rejects.toMatchObject({
        cause: { code: '23505', constraint: 'employees_pkey' }
      })
    })
  })
})

async function sampleRows(tx: NodePgDatabase) {
  return tx
    .select({ companyId: companies.id, employeeNumber: employees.employeeNumber })
    .from(companies)
    .innerJoin(employees, eq(employees.companyId, companies.id))
    .where(eq(companies.name, sampleCompanyName))
    .orderBy(companies.id, employees.employeeNumber)
}

describe('seed', () => {
  test('adds one made-up company and its employees', async () => {
    await inRollback(async (tx) => {
      expect(await seed(tx)).toBe(true)

      const rows = await sampleRows(tx)
      expect(rows.map((row) => row.employeeNumber)).toEqual(sampleEmployeeNumbers)
      expect(new Set(rows.map((row) => row.companyId)).size).toBe(1)
    })
  })

  test('changes nothing on a second run', async () => {
    await inRollback(async (tx) => {
      await seed(tx)
      const before = await sampleRows(tx)

      expect(await seed(tx)).toBe(false)
      expect(await sampleRows(tx)).toEqual(before)
    })
  })
})

describe('database', () => {
  test('listens on no network address', async () => {
    const { rows } = await db.execute(sql`select current_setting('listen_addresses') as value`)
    expect(rows).toEqual([{ value: '' }])
  })

  test('is used by a user that is not a superuser', async () => {
    const { rows } = await db.execute(
      sql`select rolsuper, rolcreaterole, rolcreatedb from pg_roles where rolname = current_user`
    )
    expect(rows).toEqual([{ rolsuper: false, rolcreaterole: false, rolcreatedb: false }])
  })
})

describe('schema', () => {
  test('has a migration for every definition', async () => {
    const journal = JSON.parse(await readFile('drizzle/meta/_journal.json', 'utf8'))
    const last = String(journal.entries.at(-1).idx).padStart(4, '0')
    const written = JSON.parse(await readFile(`drizzle/meta/${last}_snapshot.json`, 'utf8'))

    expect(await generateMigration(written, generateDrizzleJson(schema))).toEqual([])
  })
})

// Reads the tables that the migrations built, not the definitions of src/db/schema.ts.
describe('tables', () => {
  test('have the written columns, all of them required', async () => {
    const { rows } = await db.execute(sql`
      select table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable as line
      from information_schema.columns where table_schema = 'public'`)
    expect(rows.map((row) => row.line).sort()).toEqual([
      'attendance.clock_in_at timestamp with time zone NO',
      'attendance.clock_out_at timestamp with time zone NO',
      'attendance.company_id integer NO',
      'attendance.employee_number text NO',
      'attendance.overtime_minutes integer NO',
      'attendance.source_updated_at timestamp with time zone NO',
      'attendance.work_date date NO',
      'companies.id integer NO',
      'companies.name text NO',
      'employees.company_id integer NO',
      'employees.employee_number text NO'
    ])
  })
})
