const path = require('node:path')

const projectRoot = path.resolve(__dirname)

module.exports = {
  appId: 'com.pesan.pms',
  productName: 'P2L AMS',
  electronVersion: require(path.join(projectRoot, 'node_modules', 'electron', 'package.json')).version,
  npmRebuild: false,
  directories: {
    output: path.join(projectRoot, 'release'),
  },
  files: ['main.cjs', 'package.json'],
  extraResources: [
    { from: path.join(projectRoot, '.next/standalone'), to: 'server' },
    {
      from: path.join(projectRoot, '.desktop-build', 'runtime_modules'),
      to: 'server/runtime_modules',
    },
    { from: path.join(projectRoot, '.next/static'), to: 'server/.next/static' },
    { from: path.join(projectRoot, 'public'), to: 'server/public' },
    { from: process.execPath, to: 'node/node.exe' },
    { from: path.join(projectRoot, '.desktop-build', 'db-template'), to: 'db-template' },
  ],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    artifactName: 'P2L-AMS-Setup-${version}-x64.${ext}',
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: 'P2L AMS',
  },
}
