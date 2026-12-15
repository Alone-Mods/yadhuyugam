require('dotenv').config();

const bcrypt = require('bcrypt');
const db = require('./db');

const SALT_ROUNDS = 10;

async function seed() {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Clear existing data so seed is repeatable
    await client.query('TRUNCATE TABLE registrations, events, users RESTART IDENTITY CASCADE');

    const organizerHash = await bcrypt.hash('password123', SALT_ROUNDS);
    const participantHash = await bcrypt.hash('password123', SALT_ROUNDS);

    const orgRes = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'organizer')
       RETURNING id, email`,
      ['Alex Organizer', 'organizer@example.com', organizerHash]
    );
    const organizerId = orgRes.rows[0].id;

    const p1Res = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'participant')
       RETURNING id, email`,
      ['Priya Participant', 'priya@example.com', participantHash]
    );

    const p2Res = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'participant')
       RETURNING id, email`,
      ['Sam Student', 'sam@example.com', participantHash]
    );

    const events = [
      {
        title: 'Hackathon Kickoff & Team Mixer',
        description: 'Meet fellow builders, pitch ideas, and form your dream hackathon squad.',
        venue: 'Main Auditorium, Block A',
        date: '2026-12-20T09:00:00Z',
        capacity: 100,
        status: 'published',
      },
      {
        title: 'API Security & JWT Workshop',
        description: 'Hands-on session covering parameterized queries, bcrypt, and auth pitfalls.',
        venue: 'Cyber Lab 204',
        date: '2026-12-21T14:00:00Z',
        capacity: 2, // Small capacity so you can easily test full-capacity blocking!
        status: 'published',
      },
      {
        title: 'Postgres Performance Clinic',
        description: 'Indexing, transactions, and avoiding race conditions in production.',
        venue: 'Seminar Hall B',
        date: '2026-12-22T11:00:00Z',
        capacity: 40,
        status: 'published',
      },
      {
        title: 'Closing Ceremony & Demo Day (Draft)',
        description: 'Final project pitches and prize distribution.',
        venue: 'Main Auditorium, Block A',
        date: '2026-12-23T16:00:00Z',
        capacity: 150,
        status: 'draft',
      },
    ];

    const createdEvents = [];
    for (const ev of events) {
      const evRes = await client.query(
        `INSERT INTO events (organizer_id, title, description, venue, date, capacity, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, title, status`,
        [organizerId, ev.title, ev.description, ev.venue, ev.date, ev.capacity, ev.status]
      );
      createdEvents.push(evRes.rows[0]);
    }

    // Add 1 sample registration so registeredCount > 0 is immediately visible
    await client.query(
      'INSERT INTO registrations (event_id, user_id) VALUES ($1, $2)',
      [createdEvents[0].id, p1Res.rows[0].id]
    );

    await client.query('COMMIT');

    console.log('Seed completed successfully!');
    console.log('Organizer:', orgRes.rows[0].email, '(password: password123)');
    console.log('Participants:', p1Res.rows[0].email, ',', p2Res.rows[0].email, '(password: password123)');
    console.log('Events created:', createdEvents.length);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await db.pool.end();
  }
}

seed();
