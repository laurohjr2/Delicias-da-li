import { addDays } from './operations.js';
import { businessDate, isDate, saleDate, within } from './finance.js';

export const units = ['g','kg','ml','L','un.'];
export const lossReasons = ['Preço','Prazo','Sem disponibilidade','Escolheu outro fornecedor','Mudança de planos','Sem retorno','Outro'];
export const shoppingStatuses = ['Confirmado','Em produção','Pronto','Saiu para entrega'];

export function shoppingWeek(reference) {
  const today = businessDate();
  const date = isDate(reference || '') && /^20\d{2}/.test(reference) ? reference : today;
  const day = new Date(date + 'T00:00:00Z').getUTCDay();
  const from = addDays(date,-((day + 6) % 7));
  const to = addDays(from,6);
  return { date, from, to };
}

export function shoppingData(list, reference) {
  const { date, from, to } = shoppingWeek(reference);
  const orders = list('pedidos').filter(order => shoppingStatuses.includes(order.status) && within(order.date,from,to));
  const products = new Map([...list('catalogo'), ...list('catalogo_excluidos')].map(product => [product.id,product]));
  const totals = new Map();
  const missing = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const recipe = products.get(item.productId)?.recipe;
      if (!recipe?.ingredients.length) {
        missing.set(item.name,(missing.get(item.name) || 0) + item.quantity);
        continue;
      }
      for (const ingredient of recipe.ingredients) {
        const amount = ingredient.amount * item.quantity / recipe.yield;
        totals.set(ingredient.id,(totals.get(ingredient.id) || 0) + amount);
      }
    }
  }
  const rows = list('ingredientes').filter(ingredient => totals.has(ingredient.id))
    .map(ingredient => {
      const needed = totals.get(ingredient.id);
      const buy = Math.max(0, Math.ceil((needed - ingredient.stock) * 1000 - 1e-7) / 1000);
      return { ...ingredient, needed, buy };
    }).sort((a,b) => a.name.localeCompare(b.name,'pt-BR'));
  return { date, from, to, orders, rows, missing };
}

export function quoteReport(list, params) {
  const from = params.get('de') || '';
  const to = params.get('ate') || '';
  const error = (from && !isDate(from)) || (to && !isDate(to)) || (from && to && from > to)
    ? 'Informe um período válido.' : '';
  const status = params.get('status');
  const reason = params.get('motivo');
  const clients = new Map(list('clientes').map(client => [client.id,client]));
  const quotes = error ? [] : list('orcamentos').filter(quote => within(saleDate(quote),from,to))
    .sort((a,b) => saleDate(b).localeCompare(saleDate(a)) || b.id - a.id);
  const won = quotes.filter(quote => quote.status === 'Convertido');
  const lost = quotes.filter(quote => quote.status === 'Recusado');
  const conversion = won.length + lost.length ? won.length / (won.length + lost.length) : null;
  const reasons = new Map();
  for (const quote of lost) {
    const label = quote.lossReason || 'Não informado';
    reasons.set(label,(reasons.get(label) || 0) + 1);
  }
  const rows = quotes.filter(quote => (!status || quote.status === status)
      && (!reason || (quote.status === 'Recusado' && (quote.lossReason || 'Não informado') === reason)))
    .map(quote => ({ quote, client: clients.get(quote.customerId) }));
  return { error, quotes, rows, won, lost, conversion, reasons };
}
