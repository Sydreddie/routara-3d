const { defineConfig } = require('@playwright/test')
const api = 'http://127.0.0.1:8011'
const baseURL = 'http://127.0.0.1:5174'
module.exports = defineConfig({
  testDir: __dirname, workers: 1, timeout: 90000, outputDir: 'test-results',
  use: { baseURL, channel: 'chrome', viewport: {width:1440,height:900},
    launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
  webServer: [
    { command: '"'+(process.env.QA_PYTHON || 'python')+'" server.py', url: api+'/health' },
    { command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort', cwd: '../frontend',
      env: {VITE_API_BASE:api, VITE_WS_URL:'ws://127.0.0.1:8011/ws'}, url:baseURL }
  ]
})
