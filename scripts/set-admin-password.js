/* eslint-disable no-console */
// Runs in the deploy command, before the site takes traffic, so the public
// admin/umami login never works. Leaves a password that was already changed alone.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../generated/prisma/client.js';

const ADMIN_ID = '41e2b680-648e-4b09-bcd7-3e2b10c06264';

const url = new URL(process.env.DATABASE_URL);
const prisma = new PrismaClient({
  adapter: new PrismaPg(
    { connectionString: url.toString() },
    { schema: url.searchParams.get('schema') },
  ),
});

const admin = await prisma.user.findUnique({ where: { id: ADMIN_ID } });

if (admin && bcrypt.compareSync('umami', admin.password)) {
  const password = process.env.INITIAL_ADMIN_PASSWORD;

  if (!password || password.length < 16) {
    console.error('INITIAL_ADMIN_PASSWORD must be set to at least 16 characters.');
    process.exit(1);
  }

  await prisma.user.update({
    where: { id: ADMIN_ID },
    data: { password: bcrypt.hashSync(password, 10) },
  });
  console.log('Replaced the default admin password.');
} else {
  console.log('Admin password already changed.');
}

await prisma.$disconnect();
