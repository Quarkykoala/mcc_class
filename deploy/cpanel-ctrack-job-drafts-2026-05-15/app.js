const express = require('express');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const { app: apiApp } = require('./api/src/app');

const app = express();
const basePath = process.env.BASE_PATH || '/mccletters';
const webDir = path.join(__dirname, 'web');
const ctrackHandoffParser = express.urlencoded({ extended: true, limit: '64kb' });

function isApiRequest(url) {
  return (
    url === '/api' ||
    url.startsWith('/api/') ||
    url === '/health' ||
    url === `${basePath}/api` ||
    url.startsWith(`${basePath}/api/`) ||
    url === `${basePath}/health`
  );
}

app.use((req, res, next) => {
  if (!isApiRequest(req.url)) {
    return next();
  }

  if (req.url.startsWith(`${basePath}/api`)) {
    req.url = req.url.slice(basePath.length) || '/';
  }

  if (req.url === `${basePath}/health`) {
    req.url = '/health';
  }

  return apiApp(req, res, next);
});

app.post([basePath, `${basePath}/`], ctrackHandoffParser, (req, res, next) => {
  req.url = '/api/ctrack/handoff';
  return apiApp(req, res, next);
});

app.use('/assets', express.static(path.join(webDir, 'assets')));

app.use(basePath, express.static(webDir));

app.get('/', (_req, res) => {
  res.redirect(basePath);
});

app.get([basePath, `${basePath}/`, `${basePath}/*`], (_req, res) => {
  res.sendFile(path.join(webDir, 'index.html'));
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`MCC Letters app running on port ${port} at ${basePath}`);
});
