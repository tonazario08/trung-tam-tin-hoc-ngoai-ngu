import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { AttendanceService } from './attendance.service';

function arrange(enrollments) {
  const enrollment = { findMany: jest.fn().mockResolvedValue(enrollments) };
  const attendance = { upsert: jest.fn().mockResolvedValue({ id: 'attendance-1' }) };
  const tx = { enrollment, attendance };
  const prisma = { ...tx, $transaction: jest.fn(fn => fn(tx)) };
  return { service: new AttendanceService(prisma as unknown as PrismaService), tx };
}

const classId = 'class-1';
const sessionDate = '2026-12-24';

test('rejects the whole batch when any enrollment does not belong to the class', async () => {
  const { service, tx } = arrange([{ id: 'in-class' }]);

  await expect(service.bulk({
    classId, sessionDate,
    items: [
      { enrollmentId: 'in-class', status: 'PRESENT' },
      { enrollmentId: 'unmatched', status: 'PRESENT' },
    ],
  })).rejects.toBeInstanceOf(BadRequestException);
  expect(tx.enrollment.findMany).toHaveBeenCalledWith({
    where: { classId, id: { in: ['in-class', 'unmatched'] } },
    select: { id: true },
  });
  expect(tx.attendance.upsert).not.toHaveBeenCalled();
});

test('keeps the same enrollment and date key when a valid attendance is saved again', async () => {
  const { service, tx } = arrange([{ id: 'in-class' }]);
  const first = await service.bulk({ classId, sessionDate, items: [{ enrollmentId: 'in-class', status: 'PRESENT' }] });
  const second = await service.bulk({ classId, sessionDate, items: [{ enrollmentId: 'in-class', status: 'LATE' }] });
  const [firstCall, secondCall] = tx.attendance.upsert.mock.calls.map(([args]) => args);

  expect(secondCall.where).toEqual(firstCall.where);
  expect(secondCall.update).toEqual({ classId, status: 'LATE', note: null });
  expect(first).toEqual({ date: sessionDate, count: 1, items: [{ id: 'attendance-1' }] });
  expect(second).toEqual(first);
});

test('leaves an empty attendance batch a no-op', async () => {
  const { service, tx } = arrange([]);

  await expect(service.bulk({ classId, sessionDate, items: [] }))
    .resolves.toEqual({ date: sessionDate, count: 0, items: [] });
  expect(tx.enrollment.findMany).not.toHaveBeenCalled();
  expect(tx.attendance.upsert).not.toHaveBeenCalled();
});
