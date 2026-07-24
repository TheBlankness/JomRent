import { CONNECTION_STRING } from '$env/static/private';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

const client = neon(CONNECTION_STRING);

export const db = drizzle({ client, schema });
export { client as sql };
