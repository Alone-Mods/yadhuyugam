require('dotenv').config();

const bcrypt = require('bcrypt');
const db = require('./db');

const SALT_ROUNDS = 10;

async function seed() {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Clear existing data so seed is repeatable
    await client.query(
      'TRUNCATE TABLE team_members, registrations, events, users RESTART IDENTITY CASCADE'
    );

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
       RETURNING id, name, email`,
      ['Priya Participant', 'priya@example.com', participantHash]
    );

    const p2Res = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'participant')
       RETURNING id, name, email`,
      ['Sam Student', 'sam@example.com', participantHash]
    );

    const events = [
      {
        title: 'Hackathon Build Sprint',
        description: 'Form a team of 3 to 6 builders and ship a working prototype in 24 hours.',
        venue: 'Main Auditorium, Block A',
        date: '2026-12-20T09:00:00Z',
        capacity: 30,
        status: 'published',
        event_type: 'team',
        min_team_size: 3,
        max_team_size: 6,
      },
      {
        title: 'API Security & JWT Workshop',
        description: 'Hands-on solo session covering parameterized queries, bcrypt, and auth pitfalls.',
        venue: 'Cyber Lab 204',
        date: '2026-12-21T14:00:00Z',
        capacity: 2,
        status: 'published',
        event_type: 'solo',
        min_team_size: 1,
        max_team_size: 1,
      },
      {
        title: 'CTF Cyber Defense Challenge',
        description: 'Team capture-the-flag competition. Teams of 3 to 5 members.',
        venue: 'Seminar Hall B',
        date: '2026-12-22T11:00:00Z',
        capacity: 20,
        status: 'published',
        event_type: 'team',
        min_team_size: 3,
        max_team_size: 5,
      },
      {
        title: 'Closing Ceremony & Demo Day (Draft)',
        description: 'Final project pitches and prize distribution.',
        venue: 'Main Auditorium, Block A',
        date: '2026-12-23T16:00:00Z',
        capacity: 150,
        status: 'draft',
        event_type: 'solo',
        min_team_size: 1,
        max_team_size: 1,
      },
    ];

    const createdEvents = [];
    for (const ev of events) {
      const evRes = await client.query(
        `INSERT INTO events (
           organizer_id, title, description, venue, date, capacity, status,
           event_type, min_team_size, max_team_size
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, title, status, event_type`,
        [
          organizerId,
          ev.title,
          ev.description,
          ev.venue,
          ev.date,
          ev.capacity,
          ev.status,
          ev.event_type,
          ev.min_team_size,
          ev.max_team_size,
        ]
      );
      createdEvents.push(evRes.rows[0]);
    }

    // Add 1 sample team registration on Event #1 so registeredCount > 0 is immediately visible
    const regRes = await client.query(
      `INSERT INTO registrations (event_id, user_id, student_id, participant_name, team_name)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [createdEvents[0].id, p1Res.rows[0].id, 'KTE23CS001', p1Res.rows[0].name, 'Cyber Hawks']
    );

    const sampleTeam = [
      { name: p1Res.rows[0].name, student_id: 'KTE23CS001', is_leader: true },
      { name: 'Arjun Menon', student_id: 'KTE23CS002', is_leader: false },
      { name: 'Diya Nair', student_id: 'KTE23CS003', is_leader: false },
    ];
    for (const m of sampleTeam) {
      await client.query(
        `INSERT INTO team_members (registration_id, event_id, name, student_id, is_leader)
         VALUES ($1, $2, $3, $4, $5)`,
        [regRes.rows[0].id, createdEvents[0].id, m.name, m.student_id, m.is_leader]
      );
    }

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
