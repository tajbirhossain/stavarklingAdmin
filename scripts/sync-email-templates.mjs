// lib/emailTemplates.ts is shared with the public site, which deploys separately.
// Copy it there:            npm run email-templates:sync
// Check they match (CI):    npm run email-templates:sync -- --check
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'lib', 'emailTemplates.ts')
const target = path.join(root, '..', 'stavarkling', 'lib', 'emailTemplates.ts')

const src = fs.readFileSync(source, 'utf8')
const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null

if (process.argv.includes('--check')) {
  if (current !== src) {
    console.error('stavarkling/lib/emailTemplates.ts is out of date. Run: npm run email-templates:sync')
    process.exit(1)
  }
  console.log('Email templates are in sync.')
} else if (current === src) {
  console.log('Already in sync.')
} else {
  fs.writeFileSync(target, src)
  console.log('Copied lib/emailTemplates.ts to stavarkling/lib/emailTemplates.ts')
}
