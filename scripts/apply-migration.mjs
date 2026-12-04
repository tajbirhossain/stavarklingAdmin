// Apply one SQL file from db/migrations: npm run db:migrate -- 014_test_applicants.sql
import nextEnv from '@next/env'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import pg from 'pg'

const { loadEnvConfig } = nextEnv

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const migrationsDir = path.join(root, 'db', 'migrations')

loadEnvConfig(root)

const name = process.argv[2]
if (!name) {
  console.error('Usage: npm run db:migrate -- <file.sql>')
  process.exit(1)
}

const sqlPath = path.resolve(migrationsDir, name)
if (path.dirname(sqlPath) !== migrationsDir || !fs.existsSync(sqlPath)) {
  console.error(`Migration not found in db/migrations: ${name}`)
  process.exit(1)
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL missing in admin-panel/.env.local')
  process.exit(1)
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 1,
})

try {
  await pool.query(fs.readFileSync(sqlPath, 'utf8'))
  console.log(`Applied ${name}`)
} catch (err) {
  console.error('Migration failed:', err instanceof Error ? err.message : err)
  process.exitCode = 1
} finally {
  await pool.end()
}
