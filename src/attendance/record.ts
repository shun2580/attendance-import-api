// Reads one row of the request. Nothing here touches the web server or the database.
import { z } from 'zod'
import { type Field, messages } from './messages.js'

export type AttendanceRecord = {
  employeeNumber: string
  workDate: string
  clockInAt: string
  clockOutAt: string
  overtimeMinutes: number
  sourceUpdatedAt: string
}

export type RowError = { field: Field | null; reason: string }

export type CheckedRow = {
  row: number // 1 is the first of `records`
  // As the source sent them, to show in the answer. null when there is no usable text.
  sentEmployeeNumber: string | null
  sentWorkDate: string | null
  // Set only when both are readable. Rows with the same pair are the same attendance.
  identity: { employeeNumber: string; workDate: string } | null
// A row is either a record with no reason, or no record with one reason or more.
} & ({ record: AttendanceRecord; errors: [] } | { record: null; errors: RowError[] })

const EmployeeNumber = z.string().min(1).max(20)
const WorkDate = z.iso.date()
const Time = z.iso.datetime({ offset: true })
const OvertimeMinutes = z.int().min(0).max(1440)

// The database holds no NUL character, no year 0000 and no offset of 16 hours or more. One such
// value can stop the saving of other good rows there, so it fails only its own row here.
// Half of a surrogate pair (a broken character) is different: it is saved as another character
// without an error, so its row fails here too.
const NUL = '\u0000'
const hasStorableCharacters = (text: string): boolean => !text.includes(NUL) && text.isWellFormed()

// Each check returns every reason of its field. A check that needs an earlier one to pass is not
// run when the earlier one fails, so no reason only repeats another.
const employeeNumberReasons = (value: unknown): string[] => {
  const reasons: string[] = []
  if (typeof value === 'string' && !hasStorableCharacters(value)) reasons.push(messages.employeeNumberCharacter)
  if (!EmployeeNumber.safeParse(value).success) reasons.push(messages.employeeNumberShape)
  return reasons
}

const workDateReasons = (value: unknown): string[] => {
  if (!WorkDate.safeParse(value).success) return [messages.workDateShape]
  return (value as string).startsWith('0000') ? [messages.workDateYear] : []
}

const timeReasons = (value: unknown): string[] => {
  // The length limit keeps out very long fractions of a second, which the database refuses.
  const time = Time.max(40).safeParse(value)
  if (!time.success) return [messages.timeShape]
  const reasons: string[] = []
  if (time.data.startsWith('0000')) reasons.push(messages.timeYear)
  const offsetHours = /[+-](\d{2}):\d{2}$/.exec(time.data)?.[1]
  if (Number(offsetHours ?? 0) >= 16) reasons.push(messages.timeOffset)
  return reasons
}

const overtimeReasons = (value: unknown): string[] =>
  OvertimeMinutes.safeParse(value).success ? [] : [messages.overtimeShape]

// The order here is the order of the reasons in the answer.
const FIELD_CHECKS: [Field, (value: unknown) => string[]][] = [
  ['employee_number', employeeNumberReasons],
  ['work_date', workDateReasons],
  ['clock_in_at', timeReasons],
  ['clock_out_at', timeReasons],
  ['overtime_minutes', overtimeReasons],
  ['source_updated_at', timeReasons]
]

const asSent = (value: unknown): string | null =>
  typeof value === 'string' && hasStorableCharacters(value) ? value : null

export const readRow = (value: unknown, row: number): CheckedRow => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {
      row, sentEmployeeNumber: null, sentWorkDate: null, identity: null,
      record: null, errors: [{ field: null, reason: messages.notAnObject }]
    }
  }

  const sent = value as Partial<Record<Field, unknown>>
  const errors = FIELD_CHECKS.flatMap(([field, check]): RowError[] => {
    const value = sent[field]
    const reasons = value === undefined || value === null ? [messages.missing(field)] : check(value)
    return reasons.map((reason) => ({ field, reason }))
  })

  const readable = !errors.some(({ field }) => field === 'employee_number' || field === 'work_date')
  const base = {
    row,
    sentEmployeeNumber: asSent(sent.employee_number),
    sentWorkDate: asSent(sent.work_date),
    identity: readable
      ? { employeeNumber: sent.employee_number as string, workDate: sent.work_date as string }
      : null
  }

  // The two times are compared only when neither has a reason of its own.
  const timesReadable = !errors.some(({ field }) => field === 'clock_in_at' || field === 'clock_out_at')
  // Compared as instants, so two different offsets are compared correctly.
  if (timesReadable && Date.parse(sent.clock_out_at as string) <= Date.parse(sent.clock_in_at as string)) {
    errors.push({ field: 'clock_out_at', reason: messages.clockOutNotAfterClockIn })
  }
  if (errors.length > 0) return { ...base, record: null, errors }

  const record: AttendanceRecord = {
    employeeNumber: sent.employee_number as string,
    workDate: sent.work_date as string,
    clockInAt: sent.clock_in_at as string,
    clockOutAt: sent.clock_out_at as string,
    overtimeMinutes: sent.overtime_minutes as number,
    sourceUpdatedAt: sent.source_updated_at as string
  }
  return { ...base, record, errors: [] }
}
