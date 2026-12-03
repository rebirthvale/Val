const http = require('http');
const fs = require('fs');
const path = require('path');
const { JsonSchemaStore } = require('./src/store/db');
const { AuthService } = require('./src/services/authService');
const { ValidationService } = require('./src/services/validationService');
const { InventoryService } = require('./src/services/inventoryService');
const { OutboundTransactionService } = require('./src/services/outboundTransactionService');
const { ActivityLogService } = require('./src/services/activityLogService');
const { OutboundOrchestrationService } = require('./src/services/outboundOrchestrationService');
const { ApiGateway } = require('./src/gateway/apiGateway');

const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * Composes all SOA microservices behind the API Gateway and returns a Node HTTP server.
 */
function createAppServer(options = {}) {
  const store = new JsonSchemaStore(options.dbPath);
  const authService = new AuthService(store);
  const validationService = new ValidationService();
  const inventoryService = new InventoryService(store);
  const outboundTransactionService = new OutboundTransactionService(store);
  const activityLogService = new ActivityLogService(store);
  const outboundOrchestrationService = new OutboundOrchestrationService({
    validationService,
    inventoryService,
    outboundTransactionService,
    activityLogService,
  });

  const gateway = new ApiGateway({
    store,
    authService,
    validationService,
    inventoryService,
    outboundTransactionService,
    activityLogService,
    outboundOrchestrationService,
  });

  const server = http.createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

      if (parsedUrl.pathname.startsWith('/api/')) {
        const rawBody = await readRequestBody(req);
        return await gateway.handleRequest(req, res, parsedUrl, rawBody);
      }

      // Static frontend files
      const reqPath = parsedUrl.pathname === '/' ? '/index.html' : parsedUrl.pathname;
      const safeRelPath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      const filePath = path.join(PUBLIC_DIR, safeRelPath);

      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal Server Error', details: err.message }));
    }
  });

  return { server, store, gateway };
}

if (require.main === module) {
  const PORT = parseInt(process.env.PORT || '3000', 10);
  const { server } = createAppServer();
  server.listen(PORT, () => {
    console.log(`WMS Outbound Management server running at http://localhost:${PORT}`);
  });
}

module.exports = { createAppServer };
