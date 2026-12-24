import { Injectable, BadRequestException } from '@nestjs/common';
import type { Attendance } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class AttendanceService {
  constructor(private prisma: PrismaService) {}
  async list(q: any) {
    const where: any = {};
    if (q.classId) where.classId = q.classId;
    if (q.sessionDate) where.sessionDate = new Date(q.sessionDate);
    return this.prisma.attendance.findMany({ where, orderBy: { sessionDate: 'desc' }, include: { enrollment: { include: { student: true } } } });
  }
  // Bulk: [{enrollmentId, status, note}] + classId + sessionDate
  async bulk(dto: any) {
    const { classId, sessionDate } = dto;
    const date = new Date(sessionDate);
    if (isNaN(date.getTime())) throw new BadRequestException('sessionDate khong hop le (YYYY-MM-DD)');

    const items = dto.items ?? [];
    if (!Array.isArray(items)) throw new BadRequestException('Danh sách điểm danh không hợp lệ.');
    if (!items.length) return { date: sessionDate, count: 0, items: [] };

    if (typeof classId !== 'string' || !classId ||
        items.some(item => typeof item?.enrollmentId !== 'string' || !item.enrollmentId)) {
      throw new BadRequestException('Thiếu lớp hoặc mã ghi danh hợp lệ.');
    }

    const enrollmentIds = [...new Set<string>(items.map(item => item.enrollmentId))];
    return this.prisma.$transaction(async tx => {
      const enrollments = await tx.enrollment.findMany({
        where: { classId, id: { in: enrollmentIds } },
        select: { id: true },
      });
      if (enrollments.length !== enrollmentIds.length) {
        throw new BadRequestException('Có ghi danh không thuộc lớp đang điểm danh.');
      }

      const results: Attendance[] = [];
      for (const { enrollmentId, status, note } of items) {
        results.push(await tx.attendance.upsert({
          where: { uq_attendance_session: { enrollmentId, sessionDate: date } },
          update: { classId, status, note: note || null },
          create: { enrollmentId, classId, sessionDate: date, status, note: note || null },
        }));
      }
      return { date: sessionDate, count: results.length, items: results };
    });
  }
}
