import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin, Users } from 'lucide-react';
import {
  formatEventDate,
  getAssetUrl,
  getRegisteredCount,
  isEventEnded,
  isRegistrationClosed,
} from '../api';

function posterGradient(category) {
  return (
    {
      Hackathon: 'linear-gradient(145deg,#142b46,#52677f)',
      CTF: 'linear-gradient(145deg,#101f33,#3e526a)',
      Workshop: 'linear-gradient(145deg,#263d57,#71859b)',
      Cultural: 'linear-gradient(145deg,#26384b,#64768a)',
      'Tech Talk': 'linear-gradient(145deg,#172b43,#536b84)',
    }[category] || 'linear-gradient(145deg,#142b46,#657b94)'
  );
}

function categorySymbol(category) {
  return (
    {
      Hackathon: '⌘',
      CTF: '⌖',
      Workshop: '✳',
      'Tech Talk': '◉',
      Cultural: '♫',
    }[category] || '✦'
  );
}

export default function EventCard({ event }) {
  const registered = getRegisteredCount(event);
  const capacity = Number(event.capacity || 0);
  const spotsLeft = Math.max(0, capacity - registered);
  const isFull = capacity > 0 && spotsLeft === 0;
  const isEnded = isEventEnded(event);
  const isRegClosed = isRegistrationClosed(event);
  const posterSrc = getAssetUrl(event.banner_url);
  const category = event.category || 'General';

  return (
    <article className="event-card">
      <Link to={`/events/${event.id}`}>
        <div className="poster">
          {posterSrc ? (
            <img src={posterSrc} alt={`${event.title} poster`} />
          ) : (
            <div className="poster-placeholder" style={{ background: posterGradient(category) }}>
              <span className="poster-symbol">{categorySymbol(category)}</span>
              <strong>{event.title}</strong>
              <span style={{ fontSize: 10, opacity: 0.8, letterSpacing: 1 }}>
                {category.toUpperCase()} · EVENTHUB
              </span>
            </div>
          )}
          <span className="poster-chip">{category}</span>
        </div>
      </Link>

      <div className="card-body">
        <div className="badge-row">
          <span className="tag tag-blue">
            {event.event_type === 'team'
              ? `Team ${event.min_team_size}–${event.max_team_size}`
              : 'Solo'}
          </span>
          <span className="tag">{category}</span>
          {isEnded && (
            <span className="tag">{event.status === 'ended' ? 'Ended' : 'Past'}</span>
          )}
          {!isEnded && isRegClosed && <span className="tag tag-amber">Reg. closed</span>}
          {event.status === 'draft' && <span className="tag tag-amber">Draft</span>}
        </div>

        <Link to={`/events/${event.id}`}>
          <h3>{event.title}</h3>
        </Link>

        <p className="event-desc">{event.description || 'No description provided.'}</p>

        <div className="meta-list">
          <div className="meta-item">
            <CalendarDays size={13} />
            <span>{formatEventDate(event.date)}</span>
          </div>
          <div className="meta-item">
            <MapPin size={13} />
            <span>{event.venue}</span>
          </div>
          <div className="meta-item">
            <Users size={13} />
            <span>
              {registered}/{capacity} registered · {isFull ? 'Full' : `${spotsLeft} spots left`}
            </span>
          </div>
        </div>

        <div className="card-footer">
          <span className="spots">
            {event.registration_deadline ? (
              <>
                Register by <strong>{formatEventDate(event.registration_deadline)}</strong>
              </>
            ) : (
              <strong>{isFull ? 'Waitlist closed' : `${spotsLeft} spots left`}</strong>
            )}
          </span>
          <Link to={`/events/${event.id}`} className="btn btn-secondary btn-sm">
            View event <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </article>
  );
}
