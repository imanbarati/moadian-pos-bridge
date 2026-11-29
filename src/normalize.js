const round = (n) => Math.round(Number(n || 0));

export function toMoadianInvoice(order, config) {
  const lines = (order.line_items || []).map((item, index) => {
    const quantity = Number(item.quantity || 1);
    const unitPrice = round(item.price || item.total || 0);
    const total = round(item.total ?? unitPrice * quantity);
    const vatRate = Number(item.vat_rate ?? config.DEFAULT_VAT_RATE ?? 9);
    const vat = Math.round((total * vatRate) / 100);
    return {
      sstid: item.sku || config.DEFAULT_PRODUCT_CODE || `ITEM-${index + 1}`,
      sstt: String(item.name || `Item ${index + 1}`).slice(0, 200),
      am: quantity,
      mu: null,
      fee: unitPrice,
      prdis: total,
      dis: 0,
      adis: total,
      vra: vatRate,
      vam: vat,
      tsstam: total + vat,
    };
  });

  const subtotal = lines.reduce((sum, line) => sum + line.prdis, 0);
  const vatTotal = lines.reduce((sum, line) => sum + line.vam, 0);
  const billTotal = round(order.total ?? subtotal + vatTotal);

  return {
    uid: String(order.id ?? order.order_id ?? `local-${Date.now()}`),
    header: {
      taxid: null,
      indatim: Date.parse(order.date_created || order.created_at || new Date().toISOString()),
      inty: 1,
      inno: String(order.number || order.id || ''),
      inp: 1,
      ins: 1,
      tins: config.MOADIAN_TAX_ID || '',
      tprdis: subtotal,
      tdis: 0,
      tadis: subtotal,
      tvam: vatTotal,
      todam: 0,
      tbill: billTotal,
      setm: 2,
      insp: subtotal,
      tvop: vatTotal,
    },
    body: lines,
    payments: [],
  };
}

export function validateInvoice(invoice) {
  const errors = [];
  if (!invoice?.header) return ['missing header'];
  const h = invoice.header;
  if (!h.tins) errors.push('MOADIAN_TAX_ID is missing (header.tins)');
  if (!Number.isFinite(h.indatim)) errors.push('header.indatim is not a valid timestamp');
  if (!Array.isArray(invoice.body) || invoice.body.length === 0) errors.push('invoice body has no lines');
  if (h.tbill <= 0) errors.push('header.tbill must be positive');
  return errors;
}
