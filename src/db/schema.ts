import { date, foreignKey, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'

export const companies = pgTable('companies', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull()
})

// An employee number alone identifies nobody: two companies may use the same number.
export const employees = pgTable(
  'employees',
  {
    companyId: integer('company_id').notNull(),
    employeeNumber: text('employee_number').notNull()
  },
  (table) => [
    primaryKey({ name: 'employees_pkey', columns: [table.companyId, table.employeeNumber] }),
    foreignKey({ name: 'employees_company_fkey', columns: [table.companyId], foreignColumns: [companies.id] })
  ]
)

// One record for each company, employee number and work date (docs/spec.md, section 5).
export const attendance = pgTable(
  'attendance',
  {
    companyId: integer('company_id').notNull(),
    employeeNumber: text('employee_number').notNull(),
    // The date in Japan. Dates and times are read and written as text; a time is kept to the microsecond.
    workDate: date('work_date', { mode: 'string' }).notNull(),
    clockInAt: timestamp('clock_in_at', { withTimezone: true, mode: 'string' }).notNull(),
    clockOutAt: timestamp('clock_out_at', { withTimezone: true, mode: 'string' }).notNull(),
    overtimeMinutes: integer('overtime_minutes').notNull(),
    sourceUpdatedAt: timestamp('source_updated_at', { withTimezone: true, mode: 'string' }).notNull()
  },
  (table) => [
    primaryKey({ name: 'attendance_pkey', columns: [table.companyId, table.employeeNumber, table.workDate] }),
    foreignKey({
      name: 'attendance_employee_fkey',
      columns: [table.companyId, table.employeeNumber],
      foreignColumns: [employees.companyId, employees.employeeNumber]
    })
  ]
)
