async function fetchJson(url, headers = {}) {
  const response = await fetch(url, { headers: { Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`GET ${url} failed: ${response.status}`);
  return response.json();
}

function wooUrl(config, path, params = {}) {
  const query = new URLSearchParams(params).toString();
  if (config.WOO_REST_MODE === 'pretty') {
    return `${config.WOO_BASE_URL}/wp-json/wc/v3/${path}${query ? `?${query}` : ''}`;
  }
  const route = `/wc/v3/${path}${query ? `?${query}` : ''}`;
  return `${config.WOO_BASE_URL}/wp/index.php?rest_route=${encodeURIComponent(route)}`;
}

export function getWooOrders(config, params = { per_page: 20 }) {
  const key = config.WOO_CONSUMER_KEY;
  const secret = config.WOO_CONSUMER_SECRET;
  if (!key || !secret) throw new Error('WOO_CONSUMER_KEY and WOO_CONSUMER_SECRET are required');
  const auth = `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`;
  return fetchJson(wooUrl(config, 'orders', params), { Authorization: auth });
}

export function getCrmContent(config, path = 'wp/v2/posts') {
  const base = config.CRM_BASE_URL.endsWith('=') ? config.CRM_BASE_URL : `${config.CRM_BASE_URL}&`;
  return fetchJson(`${base}${encodeURIComponent(`/${path}?per_page=20&_fields=id,title,excerpt,link`)}`);
}

export function getTavposOrders(config) {
  if (!config.TAVPOS_TOKEN) throw new Error('TAVPOS_TOKEN is required');
  return fetchJson(`${config.TAVPOS_BASE_URL}${config.TAVPOS_API_PATH}`, { Authorization: `Bearer ${config.TAVPOS_TOKEN}` });
}
