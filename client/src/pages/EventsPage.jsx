import { useEffect, useState } from 'react';
import { CalendarDays, Search } from 'lucide-react';
import { getEvents, isEventEnded } from '../api';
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
        <div>
          <h1 className="page-title">Events</h1>
          <p className="page-subtitle">Browse upcoming and past events.</p>
        </div>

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
          </div>
        ) : (
          <>
            <section id="upcoming">
              <div className="section-head">
                <div>
                  <h2 className="section-title">Upcoming events</h2>
                  <p className="section-note">{upcomingEvents.length} upcoming</p>
                </div>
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
                    <h2 className="section-title">Past events</h2>
                    <p className="section-note">{pastEvents.length} completed</p>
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
