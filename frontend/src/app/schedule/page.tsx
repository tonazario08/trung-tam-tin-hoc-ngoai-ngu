'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import Layout from '@/components/Layout';
import { Btn, Card, Input } from '@/components/ui';
import { api, WEEKDAYS } from '@/lib/api';

type ScheduleRow = {
  scheduleId: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  classCode: string;
  courseName: string;
  teacherName: string;
  roomName: string;
};

type SelectedWeek = { start: string };
type ScheduleResult =
  | { week: SelectedWeek; status: 'error' }
  | { week: SelectedWeek; status: 'success'; rows: ScheduleRow[] };

const DAYS = [2, 3, 4, 5, 6, 7, 1];
const BUTTON_FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

function shiftDays(date: string, days: number) {
  const shifted = new Date(date + 'T00:00:00Z');
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().split('T')[0];
}

function mondayFor(date: Date) {
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().split('T')[0];
}

function currentWeekStart() {
  const today = new Date();
  // Start from the browser's calendar date before using UTC for date-only arithmetic.
  return mondayFor(new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())));
}

function formatDate(date: string, withYear = false) {
  const [year, month, day] = date.split('-');
  return withYear ? day + '/' + month + '/' + year : day + '/' + month;
}

export default function SchedulePage() {
  const [week, setWeek] = useState<SelectedWeek | null>(null);
  const [result, setResult] = useState<ScheduleResult | null>(null);
  const schedule = result?.week === week ? result : null;

  useEffect(() => {
    setWeek({ start: currentWeekStart() });
  }, []);

  useEffect(() => {
    if (!week) return;

    const controller = new AbortController();
    api('/classes/schedule/week?weekStart=' + encodeURIComponent(week.start), { signal: controller.signal })
      .then((rows: ScheduleRow[]) => {
        if (!Array.isArray(rows)) throw new Error('Invalid schedule response');
        if (!controller.signal.aborted) setResult({ week, status: 'success', rows });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ week, status: 'error' });
      });
    return () => controller.abort();
  }, [week]);

  function selectWeek(start: string) {
    setWeek(selected => selected?.start === start ? selected : { start });
  }

  function moveWeek(days: number) {
    setWeek(selected => selected && { start: shiftDays(selected.start, days) });
  }

  function chooseDate(event: ChangeEvent<HTMLInputElement>) {
    const selected = new Date(event.target.value + 'T00:00:00Z');
    if (!Number.isNaN(selected.getTime())) selectWeek(mondayFor(selected));
  }

  return (
    <Layout>
      <h1 className="text-2xl font-bold mb-4">Thời khóa biểu tuần</h1>
      {week && (
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div role="group" aria-label="Điều hướng tuần" className="flex flex-wrap gap-2">
              <Btn variant="secondary" className={BUTTON_FOCUS} onClick={() => moveWeek(-7)}>Tuần trước</Btn>
              <Btn variant="secondary" className={BUTTON_FOCUS} onClick={() => selectWeek(currentWeekStart())}>Tuần này</Btn>
              <Btn variant="secondary" className={BUTTON_FOCUS} onClick={() => moveWeek(7)}>Tuần sau</Btn>
            </div>
            <div>
              <label htmlFor="schedule-date" className="mb-1 block text-sm font-medium">Chọn ngày trong tuần</label>
              <Input id="schedule-date" type="date" value={week.start} onChange={chooseDate} />
            </div>
          </div>
          <p className="text-sm font-medium text-gray-700" aria-live="polite">
            Tuần {formatDate(week.start, true)} – {formatDate(shiftDays(week.start, 6), true)}
          </p>
        </div>
      )}
      {!schedule && <p role="status">Đang tải thời khóa biểu…</p>}
      {schedule?.status === 'error' && (
        <div>
          <p role="alert" className="text-red-700">Không tải được thời khóa biểu.</p>
          <button type="button" onClick={() => setWeek({ start: schedule.week.start })} className="mt-2 text-blue-700 underline">
            Thử lại
          </button>
        </div>
      )}
      {schedule?.status === 'success' && (schedule.rows.length === 0 ? (
        <Card><p role="status" className="text-sm text-gray-700">Không có lớp trong tuần này.</p></Card>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {DAYS.map((weekday, index) => {
            const date = shiftDays(schedule.week.start, index);
            const dayRows = schedule.rows.filter(row => row.sessionDate === date);
            return (
              <Card key={date} className="min-w-0">
                <h2 className="mb-2 font-bold">
                  {WEEKDAYS[weekday]} <time dateTime={date} className="text-sm font-normal text-gray-600">{formatDate(date)}</time>
                </h2>
                {dayRows.map(row => (
                  <div key={row.scheduleId} className="break-words border-b py-1 text-xs">
                    <b>{row.startTime}–{row.endTime}</b><br />
                    {row.classCode}<br />
                    {row.courseName}<br />
                    {row.teacherName && <>{row.teacherName} · </>}{row.roomName || 'Chưa xếp phòng'}
                  </div>
                ))}
                {dayRows.length === 0 && <p className="text-xs text-gray-600">Không có lớp</p>}
              </Card>
            );
          })}
        </div>
      ))}
    </Layout>
  );
}
