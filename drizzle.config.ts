import { defineConfig } from 'drizzle-kit';

if (!process.env.CONNECTION_STRING) {
	throw new Error('CONNECTION_STRING is required for Drizzle commands');
}

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: {
		url: process.env.CONNECTION_STRING
	},
	strict: true,
	verbose: true,
	schemaFilter: ['public']
});
