import { describe, expect, test } from 'vitest'
import { readRow } from '../src/attendance/record.js'

const good = {
  employee_number: '00123',
  work_date: '2026-12-24',
  clock_in_at: '2026-12-24T09:00:00+09:00',
  clock_out_at: '2026-12-24T18:30:00+09:00',
  overtime_minutes: 30,
  source_updated_at: '2026-12-24T18:35:00+09:00'
}

const timeShape = '時刻は時差を付けて送ってください(例 2026-12-24T09:00:00+09:00)'
const employeeNumberShape = '社員番号は 1〜20 文字の文字列で送ってください'
const workDateShape = '勤務日は 2026-12-24 の形で送ってください'
const overtimeShape = '残業時間は 0〜1440 の整数(分)で送ってください'
const offsetTooLarge = '時刻の時差が大きすぎます(日本時間なら +09:00 を付けてください)'
const clockOutNotAfter = '退勤時刻は出勤時刻より後にしてください'

describe('row check', () => {
  test('accepts a good row and keeps the leading zeros', () => {
    expect(readRow(good, 3)).toEqual({
      row: 3,
      sentEmployeeNumber: '00123',
      sentWorkDate: '2026-12-24',
      identity: { employeeNumber: '00123', workDate: '2026-12-24' },
      record: {
        employeeNumber: '00123',
        workDate: '2026-12-24',
        clockInAt: '2026-12-24T09:00:00+09:00',
        clockOutAt: '2026-12-24T18:30:00+09:00',
        overtimeMinutes: 30,
        sourceUpdatedAt: '2026-12-24T18:35:00+09:00'
      },
      errors: []
    })
  })

  test('drops unknown fields, a company included', () => {
    expect(readRow({ ...good, company_id: 999 }, 1).record).toEqual(readRow(good, 1).record)
  })

  test.each([
    ['not an object', 'text', null, 'データの形が正しくありません'],
    ['an array', [good], null, 'データの形が正しくありません'],
    ['null', null, null, 'データの形が正しくありません'],
    ['no employee number', { ...good, employee_number: undefined }, 'employee_number', '社員番号がありません'],
    ['a number as employee number', { ...good, employee_number: 123 }, 'employee_number', employeeNumberShape],
    ['an empty employee number', { ...good, employee_number: '' }, 'employee_number', employeeNumberShape],
    ['21 characters', { ...good, employee_number: '1'.repeat(21) }, 'employee_number', employeeNumberShape],
    ['NUL in the employee number', { ...good, employee_number: '00\u0000' }, 'employee_number', '社員番号に使えない文字が含まれています'],
    ['half of a surrogate pair in the employee number', { ...good, employee_number: '9\ud800' }, 'employee_number', '社員番号に使えない文字が含まれています'],
    ['no work date', { ...good, work_date: null }, 'work_date', '勤務日がありません'],
    ['a slash date', { ...good, work_date: '2026/12/24' }, 'work_date', workDateShape],
    ['February 30', { ...good, work_date: '2026-02-30' }, 'work_date', workDateShape],
    ['year 0000 date', { ...good, work_date: '0000-01-01' }, 'work_date', '勤務日の年が正しくありません'],
    ['no clock-in', { ...good, clock_in_at: undefined }, 'clock_in_at', '出勤時刻がありません'],
    ['no clock-out', { ...good, clock_out_at: null }, 'clock_out_at', '退勤時刻がありません'],
    ['no overtime', { ...good, overtime_minutes: undefined }, 'overtime_minutes', '残業時間がありません'],
    ['no update time', { ...good, source_updated_at: undefined }, 'source_updated_at', '更新日時がありません'],
    ['no offset', { ...good, clock_in_at: '2026-12-24T09:00:00' }, 'clock_in_at', timeShape],
    ['no seconds', { ...good, clock_in_at: '2026-12-24T09:00+09:00' }, 'clock_in_at', timeShape],
    ['offset without colon', { ...good, clock_in_at: '2026-12-24T09:00:00+0900' }, 'clock_in_at', timeShape],
    ['no offset on the clock-out', { ...good, clock_out_at: '2026-12-24T18:30:00' }, 'clock_out_at', timeShape],
    ['no offset on the update time', { ...good, source_updated_at: '2026-12-24T18:35:00' }, 'source_updated_at', timeShape],
    ['a very long fraction', { ...good, clock_in_at: `2026-12-24T09:00:00.${'1'.repeat(150)}+09:00` }, 'clock_in_at', timeShape],
    ['41 characters', { ...good, clock_in_at: `2026-12-24T09:00:00.${'1'.repeat(15)}+09:00` }, 'clock_in_at', timeShape],
    ['year 0000 time', { ...good, source_updated_at: '0000-12-24T18:35:00+09:00' }, 'source_updated_at', '時刻の年が正しくありません'],
    ['offset +16:00', { ...good, clock_in_at: '2026-12-24T09:00:00+16:00' }, 'clock_in_at', offsetTooLarge],
    ['offset -23:00', { ...good, clock_in_at: '2026-12-24T09:00:00-23:00' }, 'clock_in_at', offsetTooLarge],
    ['negative overtime', { ...good, overtime_minutes: -1 }, 'overtime_minutes', overtimeShape],
    ['1441 minutes', { ...good, overtime_minutes: 1441 }, 'overtime_minutes', overtimeShape],
    ['a fraction of a minute', { ...good, overtime_minutes: 1.5 }, 'overtime_minutes', overtimeShape],
    ['overtime as text', { ...good, overtime_minutes: '30' }, 'overtime_minutes', overtimeShape],
    ['clock-out equal to clock-in', { ...good, clock_out_at: good.clock_in_at }, 'clock_out_at', clockOutNotAfter],
    ['clock-out before clock-in across offsets', { ...good, clock_out_at: '2026-12-24T09:30:00+10:00' }, 'clock_out_at', clockOutNotAfter]
  ])('fails %s', (_name, value, field, reason) => {
    const { record, errors } = readRow(value, 1)
    expect([record, errors]).toEqual([null, [{ field, reason }]])
  })

  test.each([
    ['0 minutes', { ...good, overtime_minutes: 0 }],
    ['1440 minutes', { ...good, overtime_minutes: 1440 }],
    ['20 characters', { ...good, employee_number: '1'.repeat(20) }],
    ['20 characters that JavaScript stores as two units each', { ...good, employee_number: '𠮷'.repeat(20) }],
    ['40 characters', { ...good, clock_in_at: `2026-12-24T09:00:00.${'1'.repeat(14)}+09:00` }],
    ['offset +15:59', { ...good, source_updated_at: '2026-12-24T18:35:00+15:59' }],
    ['UTC written as Z', { ...good, clock_in_at: '2026-12-24T00:00:00Z' }]
  ])('accepts %s', (_name, value) => {
    expect(readRow(value, 1).errors).toEqual([])
  })

  test('gives every reason, in the order of the fields, the order of the times last', () => {
    const many = {
      ...good,
      employee_number: 123,
      work_date: '2026/12/24',
      clock_out_at: good.clock_in_at,
      overtime_minutes: -1,
      source_updated_at: undefined
    }
    expect(readRow(many, 1).errors).toEqual([
      { field: 'employee_number', reason: employeeNumberShape },
      { field: 'work_date', reason: workDateShape },
      { field: 'overtime_minutes', reason: overtimeShape },
      { field: 'source_updated_at', reason: '更新日時がありません' },
      { field: 'clock_out_at', reason: clockOutNotAfter }
    ])
    expect(readRow({}, 1).errors).toEqual([
      { field: 'employee_number', reason: '社員番号がありません' },
      { field: 'work_date', reason: '勤務日がありません' },
      { field: 'clock_in_at', reason: '出勤時刻がありません' },
      { field: 'clock_out_at', reason: '退勤時刻がありません' },
      { field: 'overtime_minutes', reason: '残業時間がありません' },
      { field: 'source_updated_at', reason: '更新日時がありません' }
    ])
  })

  test('gives both reasons of one field that do not depend on each other', () => {
    const number = readRow({ ...good, employee_number: `${'1'.repeat(20)}\u0000` }, 1)
    expect(number.errors).toEqual([
      { field: 'employee_number', reason: '社員番号に使えない文字が含まれています' },
      { field: 'employee_number', reason: employeeNumberShape }
    ])
    const time = readRow({ ...good, source_updated_at: '0000-12-24T18:35:00+16:00' }, 1)
    expect(time.errors).toEqual([
      { field: 'source_updated_at', reason: '時刻の年が正しくありません' },
      { field: 'source_updated_at', reason: offsetTooLarge }
    ])
  })

  test.each([
    ['a date of a bad form', { work_date: '0000-02-30' }, [workDateShape]],
    ['a time of a bad form', { clock_out_at: '0000-12-24T09:00+16:00' }, [timeShape]],
    ['a missing time', { clock_out_at: undefined }, ['退勤時刻がありません']],
    ['a clock-out with a year that is not usable', { clock_out_at: '0000-12-24T18:30:00+09:00' }, ['時刻の年が正しくありません']],
    ['a clock-out with an offset too large', { clock_out_at: '2026-12-24T09:00:00+16:00' }, [offsetTooLarge]],
    ['a clock-in with an offset too large', { clock_in_at: '2026-12-24T09:00:00-23:00' }, [offsetTooLarge]]
  ])('adds no reason that depends on a failed one: %s', (_name, change, reasons) => {
    expect(readRow({ ...good, ...change }, 1).errors.map(({ reason }) => reason)).toEqual(reasons)
  })

  test('shows a badly shaped text as sent, and null for what is not usable text', () => {
    const slash = readRow({ ...good, work_date: '2026/12/24' }, 1)
    const nul = readRow({ ...good, employee_number: '00\u0000' }, 1)
    const number = readRow({ ...good, employee_number: 123 }, 1)
    const half = readRow({ ...good, employee_number: '9\ud800' }, 1)
    expect([slash.sentWorkDate, nul.sentEmployeeNumber, number.sentEmployeeNumber, half.sentEmployeeNumber])
      .toEqual(['2026/12/24', null, null, null])
  })

  test('gives the pair of number and date only when both can be read', () => {
    const pair = { employeeNumber: '00123', workDate: '2026-12-24' }
    expect(readRow({ ...good, overtime_minutes: -1 }, 1).identity).toEqual(pair)
    expect(readRow({ ...good, work_date: '2026/12/24' }, 1).identity).toBeNull()
    expect(readRow({ ...good, employee_number: 123 }, 1).identity).toBeNull()
    expect(readRow('text', 1).identity).toBeNull()
  })
})
