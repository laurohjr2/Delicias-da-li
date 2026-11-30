import { balance, businessDate, isDate } from './finance.js';
import { brl, dateBR } from './ui.js';

export const permissionFields = {
  prices: 'Alterar preços e produtos',
  payments: 'Registrar e alterar pagamentos',
  finance: 'Consultar dashboard financeiro e relatórios'
};

export const can = (user, permission) => user.role === 'admin' || user.permissions?.[permission] !== false;
export const activeOrder = order => !['Concluído', 'Cancelado'].includes(order.status);
export const deliveryTime = order => order.date + 'T' + (order.end || order.start);
export const scheduledTime = order => order.date + 'T' + order.start;
export function currentBusinessTime() {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute:'2-digit', hourCycle:'h23' }).format(new Date());
  return businessDate() + 'T' + time;
}

export function alertSummary(orders, now = currentBusinessTime()) {
  const today = now.slice(0, 10);
  const open = orders.filter(activeOrder);
  return {
    today,
    scheduled: open.filter(order => order.date === today).length,
    overdue: open.filter(order => deliveryTime(order) < now).length
  };
}
export function addDays(date, days) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0,10);
}
export function calendarPeriod(value, today) {
  const selected = isDate(value || '') && Number(value.slice(0,4)) >= 100 && Number(value.slice(0,4)) < 9999 ? value : today;
  const first = selected.slice(0,7) + '-01';
  const weekday = value => new Date(value + 'T00:00:00Z').getUTCDay();
  const previous = addDays(first,-1).slice(0,7) + '-01';
  const next = addDays(first,32).slice(0,7) + '-01';
  return { selected, first, previous, next, gridStart: addDays(first, -weekday(first)),
    weekStart: addDays(selected, -weekday(selected)), weekEnd: addDays(selected, 6 - weekday(selected)) };
}

export function whatsappText(record, customer, type) {
  const items = record.items.map(item => `${item.quantity} × ${item.name}`).join('\n');
  const schedule = `${record.method} em ${dateBR(record.date)} às ${record.start}${record.end ? ' até ' + record.end : ''}${record.address ? '\nEndereço: ' + record.address : ''}`;
  const header = `Olá, ${customer.name}! Aqui é do Delícias da Li.`;
  const total = `Total: ${brl(record.total)}.`;
  if (type === 'orcamento') {
    return `${header}\nSegue o orçamento #${record.id}:\n${items}\n\n${schedule}\n${total}\nPode nos confirmar se deseja aprovar?`;
  }
  if (type === 'cobranca') {
    return `${header}\nSegue o saldo do pedido #${record.id}, com ${schedule.charAt(0).toLowerCase() + schedule.slice(1)}.\nSaldo a pagar: ${brl(balance(record))}.`;
  }
  return `${header}\nSegue a confirmação do pedido #${record.id}:\n${items}\n\n${schedule}\n${total}\nSaldo: ${brl(balance(record))}.`;
}
export function loyaltyBalance(customer, orders, threshold) {
  const completed = orders.filter(order => order.customerId === customer.id && order.status === 'Concluído').length;
  const history = customer.loyaltyHistory || [];
  return { completed, history, available: Math.max(0, Math.floor(completed / threshold) - history.length) };
}
