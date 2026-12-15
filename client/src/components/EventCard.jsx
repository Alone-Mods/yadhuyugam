import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users } from 'lucide-react';
import { formatEventDate, getAssetUrl, getRegisteredCount } from '../api';

export default function EventCard({ event }) {
  const registered = getRegisteredCount(event);
  const capacity = Number(event.capacity || 0);
  const spotsLeft = Math.max(0, capacity - registered);
  const isFull = capacity > 0 && spotsLeft === 0;
  const bannerSrc = getAssetUrl(event.banner_url);

  return (
    <Link
      to={`/events/${event.id}`}
      className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
    >
      <div>
        {bannerSrc ? (
          <img
            src={bannerSrc}
            alt={event.title}
            className="h-36 w-full object-cover"
          />
        ) : (
          <div className="flex h-20 items-end bg-gradient-to-r from-indigo-600 to-violet-600 px-5 pb-3">
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-xs">
              {event.category || 'General'}
            </span>
          </div>
        )}

        <div className="p-5 pb-0">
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

          {bannerSrc && event.category && (
            <span className="mb-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {event.category}
            </span>
          )}

          <p className="mb-4 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
            {event.description || 'No description provided.'}
          </p>
        </div>
      </div>

      <div className="mx-5 mb-5 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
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
