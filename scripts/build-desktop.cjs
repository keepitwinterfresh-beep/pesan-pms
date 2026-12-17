const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const Database = require('better-sqlite3')

const root = path.resolve(__dirname, '..')
const standalonePath = path.join(root, '.next', 'standalone')
const staticPath = path.join(root, '.next', 'static')
const buildDataPath = path.join(root, '.desktop-build')
const templateDataPath = path.join(buildDataPath, 'db-template')
const databaseTemplatePath = path.join(templateDataPath, 'pesan-pms.db')
const baseUrl = 'http://localhost:3001'

function runNode(args, env = process.env) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env,
    stdio: 'inherit',
    windowsHide: true,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`Command failed with exit code ${result.status}: ${args.join(' ')}`)
  }
}

try {
  fs.rmSync(buildDataPath, { recursive: true, force: true })
  fs.rmSync(path.join(root, 'release'), { recursive: true, force: true })
  fs.rmSync(path.join(root, '.next-desktop'), { recursive: true, force: true })
  fs.mkdirSync(templateDataPath, { recursive: true })

  runNode(
    [path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build'],
    {
      ...process.env,
      BETTER_AUTH_URL: baseUrl,
      NEXT_PUBLIC_BASE_URL: baseUrl,
      NEXT_PUBLIC_PASSKEY_ORIGIN: baseUrl,
      NEXT_PUBLIC_PASSKEY_RP_ID: 'localhost',
      PESAN_PMS_DESKTOP_BUILD: '1',
      PESAN_PMS_DATA_DIR: templateDataPath,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  )

  if (!fs.existsSync(path.join(standalonePath, 'server.js'))) {
    throw new Error(`Next.js standalone server was not produced at ${standalonePath}`)
  }
  const standaloneModulesPath = path.join(standalonePath, 'node_modules')
  if (!fs.existsSync(path.join(standaloneModulesPath, 'next', 'package.json'))) {
    throw new Error(`Next.js runtime dependencies are missing from ${standaloneModulesPath}`)
  }
  fs.cpSync(standaloneModulesPath, path.join(buildDataPath, 'runtime_modules'), {
    recursive: true,
  })

  fs.cpSync(staticPath, path.join(standalonePath, '.next-desktop', 'static'), {
    recursive: true,
  })
  fs.cpSync(path.join(root, 'public'), path.join(standalonePath, 'public'), {
    recursive: true,
  })
  for (const name of fs.readdirSync(standalonePath)) {
    if (name.startsWith('.env')) {
      fs.rmSync(path.join(standalonePath, name), { recursive: true, force: true })
    }
  }

  runNode(
    [path.join(root, 'node_modules', 'drizzle-kit', 'bin.cjs'), 'push'],
    {
      ...process.env,
      NODE_ENV: 'production',
      PESAN_PMS_DATA_DIR: templateDataPath,
    },
  )
  if (!fs.existsSync(databaseTemplatePath)) {
    throw new Error(`Database template was not created at ${databaseTemplatePath}`)
  }
  const templateDatabase = new Database(databaseTemplatePath)
  templateDatabase.pragma('wal_checkpoint(TRUNCATE)')
  templateDatabase.pragma('journal_mode = DELETE')
  const tables = templateDatabase
    .prepare("select name from sqlite_master where type = 'table'")
    .all()
    .map((row) => row.name)
  templateDatabase.close()
  if (!tables.includes('user') || !tables.includes('properties')) {
    throw new Error('Database template is missing required application tables.')
  }
  for (const suffix of ['-wal', '-shm']) {
    fs.rmSync(`${databaseTemplatePath}${suffix}`, { force: true })
  }

  runNode([
    path.join(root, 'node_modules', 'electron-builder', 'cli.js'),
    '--projectDir',
    path.join(root, 'electron'),
    '--publish',
    'never',
    '--win',
    'nsis',
    '--config',
    path.join(root, 'electron-builder.config.cjs'),
  ])
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
