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
        end_date: '2026-12-21T09:00:00Z',
        registration_deadline: '2026-12-19T23:59:00Z',
        capacity: 30,
        status: 'published',
        event_type: 'team',
        min_team_size: 3,
        max_team_size: 6,
        category: 'Hackathon',
        rules: '1. Teams must have 3 to 6 members.\n2. All code must be written during the 24-hour sprint.\n3. Open-source libraries are allowed; pre-built projects are not.',
        prizes: '1st Place: ₹15,000 • 2nd Place: ₹8,000 • Participation certificates for all',
        contact_info: 'hackathon@example.com | +91 98765 43210',
      },
      {
        title: 'API Security & JWT Workshop',
        description: 'Hands-on solo session covering parameterized queries, bcrypt, and auth pitfalls.',
        venue: 'Cyber Lab 204',
        date: '2026-12-21T14:00:00Z',
        end_date: '2026-12-21T17:00:00Z',
        registration_deadline: '2026-12-21T12:00:00Z',
        capacity: 2,
        status: 'published',
        event_type: 'solo',
        min_team_size: 1,
        max_team_size: 1,
        category: 'Workshop',
        rules: '1. Bring your own laptop with Node.js installed.\n2. Arrive 10 minutes early for lab setup.',
        prizes: 'Completion certificate + OWASP cheat sheet pack',
        contact_info: 'cyberclub@example.com',
      },
      {
        title: 'CTF Cyber Defense Challenge',
        description: 'Team capture-the-flag competition. Teams of 3 to 5 members.',
        venue: 'Seminar Hall B',
        date: '2026-12-22T11:00:00Z',
        end_date: '2026-12-22T16:00:00Z',
        registration_deadline: '2026-12-21T23:59:00Z',
        capacity: 20,
        status: 'published',
        event_type: 'team',
        min_team_size: 3,
        max_team_size: 5,
        category: 'CTF',
        rules: '1. Do not attack the scoring server or other teams.\n2. Flag sharing between teams results in immediate disqualification.',
        prizes: '1st Place: ₹10,000 + Security Swag Kit',
        contact_info: 'ctf-ops@example.com',
      },
      {
        title: 'Closing Ceremony & Demo Day (Draft)',
        description: 'Final project pitches and prize distribution.',
        venue: 'Main Auditorium, Block A',
        date: '2026-12-23T16:00:00Z',
        end_date: '2026-12-23T19:00:00Z',
        registration_deadline: '2026-12-23T15:00:00Z',
        capacity: 150,
        status: 'draft',
        event_type: 'solo',
        min_team_size: 1,
        max_team_size: 1,
        category: 'Ceremony',
        rules: 'Each finalist team gets 4 minutes for live demo + 2 minutes Q&A.',
        prizes: 'Trophies & Sponsor Credits',
        contact_info: 'organizer@example.com',
      },
    ];

    const createdEvents = [];
    for (const ev of events) {
      const evRes = await client.query(
        `INSERT INTO events (
           organizer_id, title, description, venue, date, end_date, registration_deadline,
           capacity, status, event_type, min_team_size, max_team_size,
           category, rules, prizes, contact_info
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id, title, status, event_type`,
        [
          organizerId,
          ev.title,
          ev.description,
          ev.venue,
          ev.date,
          ev.end_date,
          ev.registration_deadline,
          ev.capacity,
          ev.status,
          ev.event_type,
          ev.min_team_size,
          ev.max_team_size,
          ev.category,
          ev.rules,
          ev.prizes,
          ev.contact_info,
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
