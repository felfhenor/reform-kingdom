import { execFileSync } from 'child_process';
import fs from 'fs-extra';
import path from 'path';

// Publishes what the hosted content editor reads (the kit's editor/ folder) plus the kit zip, so the kit needn't
// live on GitHub. Setup: README "Publishing the Mod Kit".
const KIT = path.resolve('dist/mods/reform-modkit');
const SITE = path.resolve('dist/mods-site');

if (fs.existsSync('.env')) process.loadEnvFile('.env');

const dryRun = process.argv.includes('--dry-run');
const vars = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
  'PAGES_MODKIT_PROJECT',
  'EDITOR_ORIGIN',
];
const missing = vars.filter((name) => !process.env[name]);
if (missing.length > 0 && !dryRun)
  throw new Error(`Set ${missing.join(', ')} (see README).`);
if (!fs.existsSync(path.join(KIT, 'editor')))
  throw new Error('Run npm run mods:kit first.');

fs.emptyDirSync(SITE);
fs.copySync(path.join(KIT, 'editor'), path.join(SITE, 'editor'));
fs.copySync(`${KIT}.zip`, path.join(SITE, 'reform-modkit.zip'));
// Browsers only let the editor's own site read the kit.
fs.writeFileSync(
  path.join(SITE, '_headers'),
  `/editor/*\n  Access-Control-Allow-Origin: ${process.env['EDITOR_ORIGIN'] ?? '<EDITOR_ORIGIN>'}\n`,
);

const args = [
  '--yes',
  'wrangler@4',
  'pages',
  'deploy',
  SITE,
  `--project-name=${process.env['PAGES_MODKIT_PROJECT'] ?? '<PAGES_MODKIT_PROJECT>'}`,
  '--branch=master',
  '--commit-dirty=true',
];
if (dryRun) {
  console.log(['npx', ...args].join(' '));
  if (missing.length > 0) console.log(`Still unset: ${missing.join(', ')}.`);
} else
  execFileSync('npx', args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
