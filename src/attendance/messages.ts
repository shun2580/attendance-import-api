// The reasons the source reads. They are in Japanese because the people who fix the data read them.
export const FIELD_NAMES = {
  employee_number: '社員番号',
  work_date: '勤務日',
  clock_in_at: '出勤時刻',
  clock_out_at: '退勤時刻',
  overtime_minutes: '残業時間',
  source_updated_at: '更新日時'
} as const

export type Field = keyof typeof FIELD_NAMES

export const messages = {
  notAnObject: 'データの形が正しくありません',
  missing: (field: Field) => `${FIELD_NAMES[field]}がありません`,
  employeeNumberShape: '社員番号は 1〜20 文字の文字列で送ってください',
  employeeNumberCharacter: '社員番号に使えない文字が含まれています',
  workDateShape: '勤務日は 2026-12-24 の形で送ってください',
  workDateYear: '勤務日の年が正しくありません',
  timeShape: '時刻は時差を付けて送ってください(例 2026-12-24T09:00:00+09:00)',
  timeYear: '時刻の年が正しくありません',
  timeOffset: '時刻の時差が大きすぎます(日本時間なら +09:00 を付けてください)',
  overtimeShape: '残業時間は 0〜1440 の整数(分)で送ってください',
  clockOutNotAfterClockIn: '退勤時刻は出勤時刻より後にしてください'
}
