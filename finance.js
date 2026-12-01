export const paymentMethods = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Transferência', 'Outro'];
export const paymentTypes = ['Sinal', 'Parcela', 'Quitação'];
export const legacyMethod = 'Não informada';

export const businessDate = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export function isDate(value) {
  const day = new Date(value + 'T00:00:00Z');
  return /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}
export const completionDate = order => order.completedDate || order.date;
export const saleDate = order => order.createdDate || order.date;
export const searchKey = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
export const orderFillings = order => order.fillings ?? (order.filling ? [{name:order.filling,amount:0}] : []);
export const fillingCharges = fillings => (fillings || []).reduce((sum,filling) => sum + filling.amount,0);
export const orderExtras = order => (order.extra || 0) + fillingCharges(order.fillings);
export const gross = order => order.total + order.discount;
export function orderPayments(order) {
  return [...(order.deposit > 0 ? [{ date: '', method: legacyMethod, type: 'Sinal', amount: order.deposit }] : []), ...(order.payments || [])];
}
export const received = order => orderPayments(order).reduce((sum, payment) => sum + payment.amount, 0);
export const balance = order => order.total - received(order);
export const billable = order => order.status !== 'Cancelado';

export const costFields = { ingredients: 'Ingredientes', packaging: 'Embalagem', labor: 'Mão de obra' };
export const productCost = costs => Object.keys(costFields).reduce((sum, key) => sum + (costs?.[key] || 0), 0);
export const orderCost = order => (order.deliveryCost || 0) + order.items.reduce((sum, item) => sum + (item.unitCost || 0) * item.quantity, 0);
export const hasFullCost = order => order.items.every(item => Number.isInteger(item.unitCost))
  && (order.method !== 'Entrega' || Number.isInteger(order.deliveryCost));

export function matchesOrder(order, customer, params) {
  const query = searchKey(params.get('busca'));
  const product = searchKey(params.get('produto'));
  const status = params.get('status');
  const method = params.get('modalidade');
  return (!query || [order.id, '#' + order.id, customer?.name, customer?.phone, ...order.items.map(item => item.name)]
    .some(value => searchKey(value).includes(query))) &&
    (!product || order.items.some(item => searchKey(item.name).includes(product))) &&
    (!status || order.status === status) &&
    (!method || order.method === method);
}
export function within(date, from, to) {
  return (!from || Boolean(date && date >= from)) && (!to || Boolean(date && date <= to));
}
export function reportData(list, params) {
  const customers = new Map(list('clientes').map(customer => [customer.id, customer]));
  const from = params.get('de') || '';
  const to = params.get('ate') || '';
  const method = params.get('pagamento') || '';
  const axis = ['agenda', 'recebimentos', 'concluidos'].includes(params.get('tipo')) ? params.get('tipo') : 'vendas';
  const error = (from && !isDate(from)) || (to && !isDate(to)) || (from && to && from > to)
    ? 'Informe um período válido. A data inicial deve vir antes da final.' : '';
  const candidates = error ? [] : list('pedidos').map(order => ({ order, customer: customers.get(order.customerId) }))
    .filter(({ order, customer }) => matchesOrder(order, customer, params));
  const entries = [];
  for (const { order, customer } of candidates) {
    if (axis === 'concluidos' && order.status !== 'Concluído') continue;
    const payments = orderPayments(order).filter(payment => !method || payment.method === method);
    if (axis === 'recebimentos') {
      for (const payment of payments.filter(p => within(p.date, from, to))) {
        entries.push({ order, customer, date: payment.date, payment });
      }
    } else {
      const date = axis === 'concluidos' ? completionDate(order) : axis === 'agenda' ? order.date : saleDate(order);
      if (within(date, from, to) && (!method || payments.length || order.expectedPayment === method)) entries.push({ order, customer, date });
    }
  }
  entries.sort((a, b) => b.date.localeCompare(a.date) || b.order.id - a.order.id);
  return { axis, entries, error };
}

export function reportTotals(data) {
  if (data.axis === 'recebimentos') {
    return { received: data.entries.reduce((sum, entry) => sum + entry.payment.amount, 0) };
  }
  return data.entries.filter(({ order }) => billable(order)).reduce((total, { order }) => ({
    gross: total.gross + gross(order), net: total.net + order.total,
    received: total.received + received(order), balance: total.balance + balance(order)
  }), { gross: 0, net: 0, received: 0, balance: 0 });
}

export function csvCell(value) {
  let text = String(value ?? '');
  if (typeof value === 'string' && /^\s*[=+\-@\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function reportCsv(data) {
  const reais = amount => (amount / 100).toFixed(2).replace('.', ',');
  const rows = data.axis === 'recebimentos'
    ? [['Data do pagamento','Pedido','Cliente','Status do pedido','Forma','Tipo','Valor (R$)']]
    : [[data.axis === 'concluidos' ? 'Data de conclusão (ou agendada em pedidos antigos)' : data.axis === 'agenda' ? 'Data agendada' : 'Data do pedido','Pedido','Cliente','Produtos','Status','Modalidade',
      'Forma combinada','Formas recebidas','Bruto (R$)','Desconto (R$)','Total (R$)','Recebido (R$)','Saldo (R$)','Custo estimado (R$)','Margem estimada (R$)']];
  for (const { order, customer, date, payment } of data.entries) {
    const base = [date, order.id, customer?.name];
    rows.push(payment ? [...base, order.status, payment.method, payment.type, reais(payment.amount)] : [
      ...base, order.items.map(item => item.quantity + ' × ' + item.name).join(', '), order.status, order.method, order.expectedPayment,
      [...new Set(orderPayments(order).map(item => item.method))].join(', '),
      reais(gross(order)), reais(order.discount), reais(order.total), reais(received(order)), reais(balance(order)),
      billable(order) && hasFullCost(order) ? reais(orderCost(order)) : '',
      billable(order) && hasFullCost(order) ? reais(order.total - orderCost(order)) : ''
    ]);
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

export function monthData(list, month) {
  const orders = list('pedidos');
  const sales = orders.filter(order => billable(order) && saleDate(order).startsWith(month + '-'));
  const agenda = orders.filter(order => billable(order) && order.date.startsWith(month + '-'));
  const payments = orders.flatMap(orderPayments).filter(payment => payment.date.startsWith(month + '-'));
  const movement = Array.from({ length: 4 }, (_, index) => ({
    label: ['01–07', '08–14', '15–21', '22–fim'][index], sales: 0, receipts: 0
  }));
  const week = date => movement[Math.min(3, Math.floor((Number(date.slice(-2)) - 1) / 7))];
  const products = new Map();
  for (const order of sales) {
    week(saleDate(order)).sales += order.total;
    for (const item of order.items) {
      const product = products.get(item.productId) || { name: item.name, quantity: 0, value: 0 };
      product.quantity += item.quantity;
      product.value += item.price * item.quantity;
      products.set(item.productId, product);
    }
  }
  const byMethod = new Map();
  for (const payment of payments) {
    week(payment.date).receipts += payment.amount;
    byMethod.set(payment.method, (byMethod.get(payment.method) || 0) + payment.amount);
  }
  return {
    sales, agenda, movement, products: [...products.values()].sort((a,b) => b.quantity - a.quantity).slice(0, 5), byMethod,
    gross: sales.reduce((sum, order) => sum + gross(order), 0),
    revenue: sales.reduce((sum, order) => sum + order.total, 0),
    received: payments.reduce((sum, payment) => sum + payment.amount, 0),
    outstanding: sales.reduce((sum, order) => sum + balance(order), 0)
  };
}
