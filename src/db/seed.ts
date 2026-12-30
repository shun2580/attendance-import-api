import { eq } from 'drizzle-orm'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { companies, employees } from './schema.js'

// Made-up data only.
export const sampleCompanyName = '見本の会社'
export const sampleEmployeeNumbers = ['00001', '00002', '00123']

// Adds the sample company and its employees. When the sample company is already there, nothing is changed.
export async function seed(db: NodePgDatabase): Promise<boolean> {
  return db.transaction(async (tx) => {
    const found = await tx.select().from(companies).where(eq(companies.name, sampleCompanyName))
    if (found.length > 0) return false

    const [company] = await tx.insert(companies).values({ name: sampleCompanyName }).returning()
    await tx.insert(employees).values(
      sampleEmployeeNumbers.map((employeeNumber) => ({ companyId: company!.id, employeeNumber }))
    )
    return true
  })
}
