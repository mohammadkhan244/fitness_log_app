import { useState } from 'react';
import { CAUSES, DAY_STATUSES, DOMAINS } from '../constants';
import type { Cause, DayStatus, Domain } from '../types';
import { todayEST } from '../utils/dates';
import { formatDay } from '../utils/logEntry';

export interface SessionValues {
  date: string;
  week: string;
  domain?: Domain;
  dayStatus?: DayStatus;
  cause?: Cause;
}

interface Props {
  values: SessionValues;
  onChange: (patch: Partial<SessionValues>) => void;
}

const fieldCls =
  'w-full bg-gray-800 border border-gray-700 rounded-lg px-3 h-11 text-base text-gray-100 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400';
const labelCls = 'block text-sm text-gray-300 mb-1';

export default function SessionHeader({ values, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const isToday = values.date === todayEST();
  const summary = [
    values.week && `Week ${values.week}`,
    values.domain ?? 'No location',
    values.dayStatus ? `${values.dayStatus} day${values.cause ? ` (${values.cause})` : ''}` : 'No day status',
  ].filter(Boolean).join(' · ');

  return (
    <div className="px-4 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-gray-100">
            {isToday ? 'Today' : formatDay(values.date)}
          </h1>
          <p className="text-sm text-gray-400">{isToday ? `${formatDay(values.date)} · ` : ''}{summary}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="h-11 px-3 -mr-3 text-sm font-medium text-blue-300 hover:text-blue-200 flex-shrink-0"
        >
          {open ? 'Done' : 'Change'}
        </button>
      </div>

      {open && (
        <div className="mt-3 grid grid-cols-2 gap-3 bg-gray-900 border border-gray-800 rounded-2xl p-4">
          <div>
            <label htmlFor="s-date" className={labelCls}>Date</label>
            <input
              id="s-date" type="date" value={values.date} max={todayEST()}
              onChange={(e) => { if (e.target.value) onChange({ date: e.target.value }); }}
              className={fieldCls}
            />
          </div>
          <div>
            <label htmlFor="s-week" className={labelCls}>Week</label>
            <input
              id="s-week" type="number" min="1" inputMode="numeric" value={values.week}
              onChange={(e) => onChange({ week: e.target.value })}
              className={fieldCls}
            />
          </div>
          <div>
            <label htmlFor="s-domain" className={labelCls}>Location</label>
            <select
              id="s-domain" value={values.domain ?? ''}
              onChange={(e) => onChange({ domain: (e.target.value as Domain) || undefined })}
              className={fieldCls}
            >
              <option value="">Not set</option>
              {DOMAINS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="s-status" className={labelCls}>Day status</label>
            <select
              id="s-status" value={values.dayStatus ?? ''}
              onChange={(e) => {
                const ds = (e.target.value as DayStatus) || undefined;
                // clear cause when switching back to Full
                onChange({ dayStatus: ds, cause: ds && ds !== 'Full' ? values.cause : undefined });
              }}
              className={fieldCls}
            >
              <option value="">Not set</option>
              {DAY_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          {values.dayStatus && values.dayStatus !== 'Full' && (
            <div className="col-span-2">
              <label htmlFor="s-cause" className={labelCls}>What got in the way?</label>
              <select
                id="s-cause" value={values.cause ?? ''}
                onChange={(e) => onChange({ cause: (e.target.value as Cause) || undefined })}
                className={fieldCls}
              >
                <option value="">Not set</option>
                {CAUSES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
