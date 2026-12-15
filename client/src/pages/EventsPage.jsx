import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Search } from 'lucide-react';
import { getEvents, isEventEnded } from '../api';
import { useAuth } from '../AuthContext';
import EventCard from '../components/EventCard';

const CATEGORIES = [
  'All categories',
  'General',
  'Hackathon',
  'Workshop',
  'CTF',
  'Tech Talk',
  'Cultural',
  'Ceremony',
];

export default function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [category, setCategory] = useState('All categories');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadEvents(query = '', { silent = false } = {}) {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const data = await getEvents(query);
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents(activeSearch);
    const interval = setInterval(() => {
      loadEvents(activeSearch, { silent: true });
    }, 5000);
    return () => clearInterval(interval);
  }, [activeSearch]);

  function handleSearch(e) {
    e.preventDefault();
    setActiveSearch(search);
  }

  const matchesFilter = (ev) => {
    const q = search.trim().toLowerCase();
    const matchesText =
      !q ||
      `${ev.title} ${ev.venue} ${ev.description || ''}`.toLowerCase().includes(q);
    const matchesCategory =
      category === 'All categories' || (ev.category || 'General') === category;
    return matchesText && matchesCategory;
  };

  const upcomingEvents = events.filter((ev) => !isEventEnded(ev) && matchesFilter(ev));
  const pastEvents = events.filter((ev) => isEventEnded(ev) && matchesFilter(ev));

  return (
    <main>
      <div className="container">
        <section className="hero">
          <div className="hero-content">
            <div className="eyebrow">Your campus, in motion</div>
            <h1>
              Find your next
              <br />
              big moment.
            </h1>
            <p>
              Hackathons, workshops, talks and campus experiences — all in one place.
              Discover what&apos;s happening and save your spot.
            </p>
            <div className="hero-actions">
              <a href="#upcoming" className="btn btn-primary">
                Explore events <ArrowRight size={15} />
              </a>
              {!user ? (
                <Link to="/register" className="btn btn-secondary">
                  Join EventHub
                </Link>
              ) : user.role === 'organizer' ? (
                <Link to="/organizer" className="btn btn-secondary">
                  Organizer Dashboard
                </Link>
              ) : (
                <Link to="/my-registrations" className="btn btn-secondary">
                  My Registrations
                </Link>
              )}
            </div>
          </div>
        </section>

        <form onSubmit={handleSearch} className="search-row">
          <div className="searchbox">
            <Search size={17} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, venue or keyword..."
              aria-label="Search events"
            />
          </div>
          <select
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter category"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>

        {error && (
          <div className="alert-error" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state" style={{ marginTop: 24 }}>
            <CalendarDays size={28} />
            <h3>Loading events...</h3>
            <p>Fetching the latest campus schedule.</p>
          </div>
        ) : (
          <>
            <section id="upcoming">
              <div className="section-head">
                <div>
                  <div className="eyebrow">Make it count</div>
                  <h2 className="section-title">Upcoming events</h2>
                  <p className="section-note">{upcomingEvents.length} events ready to explore</p>
                </div>
                <span className="tag tag-green">
                  <span>●</span> Open for discovery
                </span>
              </div>

              {upcomingEvents.length === 0 ? (
                <div className="empty-state">
                  <CalendarDays size={28} />
                  <h3>No upcoming events found</h3>
                  <p>Try another search or category filter.</p>
                  {(search || category !== 'All categories') && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ marginTop: 12 }}
                      onClick={() => {
                        setSearch('');
                        setActiveSearch('');
                        setCategory('All categories');
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="event-grid">
                  {upcomingEvents.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              )}
            </section>

            {pastEvents.length > 0 && (
              <section>
                <div className="section-head">
                  <div>
                    <div className="eyebrow">The highlights</div>
                    <h2 className="section-title">Past events</h2>
                    <p className="section-note">A look back at what happened on campus.</p>
                  </div>
                </div>
                <div className="event-grid">
                  {pastEvents.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
