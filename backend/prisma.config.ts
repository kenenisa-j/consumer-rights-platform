import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { defineConfig } from '@prisma/config';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env') });

export default defineConfig({
  datasource: {
    url: process.env.DATABASE_URL || 'postgresql://consumer_rights:REPLACE_WITH_RANDOM_PASSWORD@127.0.0.1:5546/consumer_rights',
  },
});

