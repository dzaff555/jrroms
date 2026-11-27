import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAttendanceCountDelta } from '../src/lib/attendance/count-adjustments.ts';
import { getDailyAttendanceEditAction } from '../src/lib/attendance/daily-edit.ts';

test('daily edit inserts attendance when an explicit date has no record', () => {
  assert.equal(getDailyAttendanceEditAction('Belum Absen', 'Hadir'), 'insert');
});

test('daily edit updates the selected record status', () => {
  assert.equal(getDailyAttendanceEditAction('Hadir', 'Izin'), 'update');
});

test('marking the selected date absent removes only that attendance record', () => {
  assert.equal(getDailyAttendanceEditAction('Izin', 'Belum Absen'), 'delete');
});

test('saving the same status does not mutate attendance', () => {
  assert.equal(getDailyAttendanceEditAction('Hadir', 'Hadir'), 'unchanged');
});

test('attendance count corrections do not produce negative values', () => {
  assert.equal(applyAttendanceCountDelta(0, -1), 0);
});
