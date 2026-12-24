import { DashboardService } from './dashboard.service';
import type { AppCacheService } from '../cache/cache.service';
import type { PrismaService } from '../prisma/prisma.service';

test('counts all overdue invoices while keeping the dashboard list capped at ten', async () => {
  const overdue = Array.from({ length: 10 }, (_, id) => ({ id }));
  const prisma = {
    student: { count: jest.fn().mockResolvedValue(20) },
    class: { count: jest.fn().mockResolvedValue(6), findMany: jest.fn().mockResolvedValue([]) },
    invoice: {
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      count: jest.fn().mockResolvedValue(12),
      findMany: jest.fn().mockResolvedValue(overdue),
      aggregate: jest.fn().mockResolvedValue({ _sum: { amountDue: 25000000 } }),
    },
    payment: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }) },
  };
  const cache = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };
  const service = new DashboardService(
    prisma as unknown as PrismaService,
    cache as unknown as AppCacheService,
  );

  const overview = await service.overview();

  expect(overview).toMatchObject({ overdueCount: 12, overdue, totalOutstanding: 25000000, cached: false });
  expect(prisma.invoice.count).toHaveBeenCalledWith({ where: { status: 'OVERDUE' } });
  expect(prisma.invoice.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { status: 'OVERDUE' },
    take: 10,
  }));
  expect(prisma.invoice.aggregate).toHaveBeenCalledWith(expect.objectContaining({
    where: { status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] } },
  }));
  expect(cache.set).toHaveBeenCalledWith('dashboard:overview', expect.objectContaining({ overdueCount: 12 }), 60);
});
