export const DEFAULTS = {
  MOADIAN_BASE_URL: 'https://tp.tax.gov.ir/requestsmanager/api/v2/',
  MOADIAN_INVOICE_PATH: 'invoice',
  WOO_BASE_URL: 'https://posmana.com/wp',
  WOO_REST_MODE: 'plain',
  CRM_BASE_URL: 'https://posmana.com/wp/index.php?rest_route=',
  TAVPOS_BASE_URL: 'https://tavpos.com',
  TAVPOS_API_PATH: '/api/orders',
  PORT: '8787',
  RAILS_URL: 'http://localhost:8787',
};

export function loadConfig(env = process.env) {
  return { ...DEFAULTS, ...Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v !== '')) };
}

export const REQUIRED = [
  'MOADIAN_CLIENT_ID',
  'MOADIAN_PRIVATE_KEY_PATH',
  'MOADIAN_CERTIFICATE_PATH',
  'MOADIAN_TAX_ID',
];

export function configStatus(config) {
  return Object.fromEntries(REQUIRED.map((key) => [key, Boolean(config[key])]));
}

export function missingKeys(config) {
  return Object.entries(configStatus(config)).filter(([, ok]) => !ok).map(([key]) => key);
}
