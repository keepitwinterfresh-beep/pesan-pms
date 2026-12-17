const { app, BrowserWindow, dialog, shell } = require('electron')
const { randomBytes } = require('node:crypto')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')

const port = 3001
const appUrl = `http://localhost:${port}`
const userDataOverride = process.env.PESAN_PMS_USER_DATA_DIR
app.setPath(
  'userData',
  userDataOverride
    ? path.resolve(userDataOverride)
    : path.join(app.getPath('appData'), 'P2L AMS'),
)
let mainWindow
let serverProcess
let serverLog
let quitting = false

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(startApplication).catch(showStartupError)
}

async function startApplication() {
  const userDataPath = app.getPath('userData')
  fs.mkdirSync(userDataPath, { recursive: true })
  initializeUserData(userDataPath)
  startServer(userDataPath)
  await waitForServer()
  createWindow()
}

function initializeUserData(userDataPath) {
  const databasePath = path.join(userDataPath, 'pesan-pms.db')
  if (!fs.existsSync(databasePath)) {
    const templatePath = path.join(process.resourcesPath, 'db-template', 'pesan-pms.db')
    if (!fs.existsSync(templatePath)) {
      throw new Error(`Database template is missing: ${templatePath}`)
    }
    fs.copyFileSync(templatePath, databasePath)
  }

  const secretPath = path.join(userDataPath, 'auth-secret')
  if (!fs.existsSync(secretPath)) {
    fs.writeFileSync(secretPath, randomBytes(32).toString('hex'), { mode: 0o600 })
  }
}

function startServer(userDataPath) {
  const nodePath = path.join(process.resourcesPath, 'node', 'node.exe')
  const serverPath = path.join(process.resourcesPath, 'server', 'server.js')
  if (!fs.existsSync(nodePath) || !fs.existsSync(serverPath)) {
    throw new Error('The bundled Node.js runtime or application server is missing.')
  }

  serverLog = fs.createWriteStream(path.join(userDataPath, 'server.log'), { flags: 'a' })
  const childEnv = {
    ...process.env,
    BETTER_AUTH_SECRET: fs.readFileSync(path.join(userDataPath, 'auth-secret'), 'utf8'),
    BETTER_AUTH_URL: appUrl,
    HOSTNAME: '127.0.0.1',
    NEXT_PUBLIC_BASE_URL: appUrl,
    NEXT_PUBLIC_PASSKEY_ORIGIN: appUrl,
    NEXT_PUBLIC_PASSKEY_RP_ID: 'localhost',
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    NODE_PATH: [
      path.join(path.dirname(serverPath), 'runtime_modules'),
      process.env.NODE_PATH,
    ]
      .filter(Boolean)
      .join(path.delimiter),
    PESAN_PMS_DATA_DIR: userDataPath,
    PORT: String(port),
  }
  delete childEnv.ELECTRON_RUN_AS_NODE

  serverProcess = spawn(nodePath, [serverPath], {
    cwd: path.dirname(serverPath),
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  serverProcess.stdout.pipe(serverLog)
  serverProcess.stderr.pipe(serverLog)
  serverProcess.on('error', (error) => {
    serverLog.write(`Failed to start server: ${error.stack || error}\n`)
  })
  serverProcess.on('exit', (code) => {
    if (!quitting && mainWindow) {
      dialog.showErrorBox(
        'P2L AMS stopped',
        `The local application server stopped (code ${code}). Details are in ${path.join(app.getPath('userData'), 'server.log')}.`,
      )
      app.quit()
    }
  })
}

async function waitForServer() {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`The local application server exited with code ${serverProcess.exitCode}.`)
    }
    if (await checkHealth()) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`The local application server did not become ready. See ${path.join(app.getPath('userData'), 'server.log')}.`)
}

function checkHealth() {
  return new Promise((resolve) => {
    const request = http.get(`http://127.0.0.1:${port}/api/health`, (response) => {
      response.resume()
      resolve(response.statusCode === 200)
    })
    request.setTimeout(1500, () => {
      request.destroy()
      resolve(false)
    })
    request.on('error', () => resolve(false))
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 640,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isAppUrl(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault()
      shell.openExternal(url)
    }
  })
  mainWindow.loadURL(appUrl)
}

function isAppUrl(url) {
  try {
    return new URL(url).origin === appUrl
  } catch {
    return false
  }
}

function showStartupError(error) {
  const logPath = path.join(app.getPath('userData'), 'server.log')
  dialog.showErrorBox('P2L AMS could not start', `${error.message}\n\nLog file: ${logPath}`)
  app.quit()
}

app.on('before-quit', () => {
  quitting = true
  if (serverProcess && serverProcess.exitCode === null) serverProcess.kill()
  if (serverLog) serverLog.end()
})

app.on('window-all-closed', () => {
  app.quit()
})
