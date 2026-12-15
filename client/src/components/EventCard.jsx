import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users } from 'lucide-react';
import { formatEventDate, getRegisteredCount } from '../api';

export default function EventCard({ event }) {
  const registered = getRegisteredCount(event);
  const capacity = Number(event.capacity || 0);
  const spotsLeft = Math.max(0, capacity - registered);
  const isFull = capacity > 0 && spotsLeft === 0;

  return (
    <Link
      to={`/events/${event.id}`}
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
    >
      <div>
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="line-clamp-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
            {event.title}
          </h2>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {event.event_type === 'team'
                ? `Team (${event.min_team_size}-${event.max_team_size})`
                : 'Solo'}
            </span>
            {event.status === 'draft' && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Draft
              </span>
            )}
          </div>
        </div>

        <p className="mb-4 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
          {event.description || 'No description provided.'}
        </p>
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-indigo-500" />
          <span>{formatEventDate(event.date)}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-indigo-500" />
          <span className="line-clamp-1">{event.venue}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-indigo-500" />
            <span>
              {registered} / {capacity} registered
            </span>
          </span>
          <span
            className={`font-medium ${isFull ? 'text-rose-600' : 'text-emerald-600'}`}
          >
            {isFull ? 'Full' : `${spotsLeft} spots left`}
          </span>
        </div>
      </div>
    </Link>
  );
}
