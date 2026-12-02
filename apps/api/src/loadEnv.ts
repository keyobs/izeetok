import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

// Deployed environments provide their own variables. Locally, the API can reuse
// the database package's existing connection without copying its credentials.
if (process.env.NODE_ENV !== 'production') {
  config({
    path: [
      fileURLToPath(new URL('../.env', import.meta.url)),
      fileURLToPath(new URL('../../../packages/database/.env', import.meta.url)),
    ],
    quiet: true,
  });
}
