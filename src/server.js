import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { loadConfig, missingKeys } from './config.js';
import { toMoadianInvoice, validateInvoice } from './normalize.js';
import { getWooOrders, getCrmContent, getTavposOrders } from './sources.js';
import { serverInformation, sendInvoice } from './moadian.js';

const config = loadConfig();
const port = Number(config.PORT);

function json(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  response.end(JSON.stringify(payload));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`);
  try {
    if (url.pathname === '/health') return json(response, 200, { ok: true, service: 'moadian-pos-bridge' });
    if (url.pathname === '/config') return json(response, 200, { missing: missingKeys(config) });
    if (url.pathname === '/invoice/preview') {
      const fixture = JSON.parse(await readFile(new URL('../test/fixtures/order.json', import.meta.url), 'utf8'));
      const invoice = toMoadianInvoice(fixture, config);
      return json(response, 200, { invoice, errors: validateInvoice(invoice) });
    }
    if (url.pathname === '/sources/woocommerce') return json(response, 200, await getWooOrders(config));
    if (url.pathname === '/sources/crm') return json(response, 200, await getCrmContent(config));
    if (url.pathname === '/sources/tavpos') return json(response, 200, await getTavposOrders(config));
    if (url.pathname === '/moadian/server-information') return json(response, 200, await serverInformation(config));
    if (url.pathname === '/invoice/submit' && request.method === 'POST') {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const invoice = body.invoice || toMoadianInvoice(body, config);
      const errors = validateInvoice(invoice);
      if (errors.length) return json(response, 400, { errors });
      return json(response, 200, await sendInvoice(config, invoice));
    }
    return json(response, 404, { error: 'not found' });
  } catch (error) {
    return json(response, 500, { error: String(error.message || error) });
  }
});

server.listen(port, () => console.log(`moadian-pos-bridge listening on http://localhost:${port}`));
