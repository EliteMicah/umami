/* eslint-disable no-console */
// Runs daily as a scheduled command. The Trailess privacy policy promises that visitor
// data is deleted after 12 months, so change both together.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// Every table that holds something about a visitor. Settings, users and websites are not here.
const TABLES = [
  'heatmap_event',
  'event_data',
  'session_data',
  'revenue',
  'error_event',
  'session_replay_saved',
  'session_replay',
  'website_event',
  'session_link',
  'session',
];

const url = new URL(process.env.DATABASE_URL);
const prisma = new PrismaClient({
  adapter: new PrismaPg(
    { connectionString: url.toString() },
    { schema: url.searchParams.get('schema') },
  ),
});

try {
  for (const table of TABLES) {
    const count = await prisma.$executeRawUnsafe(
      `delete from "${table}" where created_at < now() - interval '12 months'`,
    );
    console.log(`${table}: deleted ${count}`);
  }
} finally {
  await prisma.$disconnect();
}
