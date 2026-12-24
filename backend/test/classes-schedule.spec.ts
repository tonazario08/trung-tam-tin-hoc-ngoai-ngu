import { ClassesService } from '../src/classes/classes.service';
import type { PrismaService } from '../src/prisma/prisma.service';

const schedule = { weekday: 2, startTime: '18:30', endTime: '19:30' };

function arrange(classRoom, bookedRoom, bookedTeacher = 'other-teacher', bookedClassRoom = null) {
  const create = jest.fn(async ({ data }) => data);
  const service = new ClassesService({
    class: {
      findUnique: jest.fn(async () => ({ roomId: classRoom, teacherId: 'target-teacher' })),
    },
    classSchedule: {
      findMany: jest.fn(async () => [{
        roomId: bookedRoom,
        startTime: '18:00',
        endTime: '20:00',
        class: { teacherId: bookedTeacher, classCode: 'OTHER-01', roomId: bookedClassRoom },
      }]),
      create,
    },
  } as unknown as PrismaService);
  return { service, create };
}

test('rejects an overlapping booking of the default room when the room field is blank', async () => {
  const { service, create } = arrange('default-room', 'default-room');

  await expect(service.addSchedule('target-class', { ...schedule, roomId: '' }))
    .rejects.toThrow('Phong da duoc dung');
  expect(create).not.toHaveBeenCalled();
});

test('checks and saves an explicitly selected room ahead of the default', async () => {
  const { service } = arrange('default-room', 'default-room');

  await expect(service.addSchedule('target-class', { ...schedule, roomId: 'selected-room' }))
    .resolves.toMatchObject({ roomId: 'selected-room' });
});

test('does not treat two schedules without a room as a room conflict', async () => {
  const { service } = arrange(null, null);

  await expect(service.addSchedule('target-class', schedule))
    .resolves.toMatchObject({ roomId: null });
});

test('still rejects an overlapping booking for the same teacher', async () => {
  const { service, create } = arrange('default-room', 'other-room', 'target-teacher');

  await expect(service.addSchedule('target-class', { ...schedule, roomId: '' }))
    .rejects.toThrow('Giao vien da co lich');
  expect(create).not.toHaveBeenCalled();
});

test('checks the default room for an older booking without a slot room', async () => {
  const { service, create } = arrange('default-room', null, 'other-teacher', 'default-room');

  await expect(service.addSchedule('target-class', schedule))
    .rejects.toThrow('Phong da duoc dung');
  expect(create).not.toHaveBeenCalled();
});

test('maps sessions to dates within the class dates and resolves the room per session', async () => {
  const findMany = jest.fn(async () => [{
    id: 'class-1',
    classCode: 'ENG-01',
    name: 'English',
    course: { name: 'English' },
    teacher: null,
    room: { name: 'P101' },
    startDate: new Date('2026-12-22'),
    endDate: new Date('2026-12-26'),
    schedules: [
      { id: 'sun', weekday: 1, startTime: '16:00' },
      { id: 'sat', weekday: 7, startTime: '16:00', endTime: '18:00', room: null },
      { id: 'tue', weekday: 3, startTime: '18:00', endTime: '20:00', room: { name: 'P102' } },
      { id: 'mon', weekday: 2, startTime: '18:00' },
    ],
  }]);
  const service = new ClassesService({ class: { findMany } } as unknown as PrismaService);

  const sessions = await service.weekSchedule('2026-12-21');

  expect(sessions.map(({ scheduleId, sessionDate, roomName }) => ({ scheduleId, sessionDate, roomName })))
    .toEqual([
      { scheduleId: 'tue', sessionDate: '2026-12-22', roomName: 'P102' },
      { scheduleId: 'sat', sessionDate: '2026-12-26', roomName: 'P101' },
    ]);
});

test.each(['2026-02-30', '2026-12-22', '21/12/2026'])('rejects invalid weekStart %s', async (weekStart) => {
  const findMany = jest.fn();
  const service = new ClassesService({ class: { findMany } } as unknown as PrismaService);

  await expect(service.weekSchedule(weekStart)).rejects.toMatchObject({ status: 400 });
  expect(findMany).not.toHaveBeenCalled();
});
