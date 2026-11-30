import { balance } from './finance.js';
import { activeOrder, addDays, alertSummary, calendarPeriod, currentBusinessTime, deliveryTime, scheduledTime, whatsappText } from './operations.js';
import { badge, blank, dateBR, e, editLink, input, maps } from './ui.js';

export function orderMessages(order, customer, quote = false) {
  if (!customer?.phone || order.status === 'Cancelado') return '';
  const action = (type, label) => `<a class="action whatsapp" target="_blank" rel="noopener noreferrer" href="https://wa.me/${e(customer.phone)}?text=${encodeURIComponent(whatsappText(order,customer,type))}">${label}</a>`;
  if (quote) return action('orcamento', 'Enviar orçamento');
  return action('confirmacao', 'Enviar confirmação') +
    (balance(order) > 0 ? action('cobranca','Cobrar saldo') : '');
}

const weekday = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const monthName = date => new Intl.DateTimeFormat('pt-BR', { month:'long', year:'numeric', timeZone:'UTC' })
  .format(new Date(date + 'T00:00:00Z'));

export function agenda(list, url) {
  const now = currentBusinessTime();
  const today = now.slice(0,10);
  const period = calendarPeriod(url.searchParams.get('dia'), today);
  const week = url.searchParams.get('visao') === 'semana';
  const { selected, first, gridStart, previous, next, weekStart, weekEnd } = period;
  const agendaUrl = (date, useWeek = week) => '/agenda?dia=' + date + (useWeek ? '&amp;visao=semana' : '');
  const customers = new Map(list('clientes').map(customer => [customer.id, customer]));
  const orders = list('pedidos').filter(order => order.status !== 'Cancelado').sort((a,b) => scheduledTime(a).localeCompare(scheduledTime(b)));
  const dates = new Map();
  for (const order of orders) {
    if (!dates.has(order.date)) dates.set(order.date, []);
    dates.get(order.date).push(order);
  }
  const monthCount = orders.filter(order => order.date.startsWith(first.slice(0,7) + '-')).length;
  const daily = week ? orders.filter(order => order.date >= weekStart && order.date <= weekEnd) : dates.get(selected) || [];
  const open = daily.filter(activeOrder);
  const totals = new Map();
  for (const order of open) {
    for (const item of order.items) {
      const key = item.productId || item.name;
      const previous = totals.get(key) || { name: item.name, amount: 0 };
      previous.amount += item.quantity;
      totals.set(key, previous);
    }
  }
  const alerts = alertSummary(orders, now);
  const late = orders.filter(order => activeOrder(order) && deliveryTime(order) < now);
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    const count = (dates.get(date) || []).length;
    const label = dateBR(date) + (count ? `, ${count} pedido(s)` : '');
    return `<a class="calendar-day${date.slice(0,7) !== first.slice(0,7) ? ' outside' : ''}${date === selected ? ' selected' : ''}${date === today ? ' today' : ''}"
      aria-label="${e(label)}" ${date === today ? 'aria-current="date"' : ''} href="${agendaUrl(date,false)}">
      <span>${Number(date.slice(-2))}</span>${count ? `<strong aria-hidden="true">${count}</strong>` : ''}</a>`;
  }).join('');
  const orderRow = order => {
    const customer = customers.get(order.customerId);
    const overdue = activeOrder(order) && deliveryTime(order) < now;
    return `<article class="schedule-row"><div class="schedule-time"><strong>${e(order.start)}</strong><small>${dateBR(order.date)}</small></div>
      <div><h3>${e(customer?.name)} · #${order.id}</h3><p>${e(order.items.map(item => item.quantity + ' × ' + item.name).join(' · '))}</p>
      <div class="links">${badge(order.method)}${badge(order.status)}${overdue ? '<span class="badge" data-status="Cancelado">Atrasado</span>' : ''}</div>
      ${order.address ? `<small>${e(order.address)}</small>` : ''}</div>
      <div class="links">${editLink('pedidos',order.id)}<a class="action" href="/pedidos?ficha=${order.id}">Ficha</a>${order.address ? maps(order.address) : ''}
      <a class="action" href="/pedidos?comprovante=${order.id}">${order.proof ? 'Ver comprovante' : 'Registrar recebimento'}</a></div></article>`;
  };
  return `<div class="agenda-alerts"><a class="metric metric-link" href="${agendaUrl(today,false)}"><span>Pedidos de hoje</span><strong>${alerts.scheduled}</strong></a>
    <a class="metric metric-link" href="#atrasados"><span>Atrasados em aberto</span><strong>${alerts.overdue}</strong></a>
    <div class="metric alert-setting"><strong>Alertas no navegador</strong><button type="button" class="secondary" id="notify-toggle">Ativar alertas</button><small id="notify-state">Os avisos funcionam enquanto o sistema estiver aberto.</small></div></div>
    <div class="agenda-grid"><section class="panel calendar"><div class="calendar-header">
      <div><h2>${e(monthName(first))}</h2><small>${monthCount} pedido(s) no mês</small></div><div class="links"><a class="action" aria-label="Mês anterior" href="${agendaUrl(previous,false)}">‹</a>
      <a class="action" aria-label="Mês seguinte" href="${agendaUrl(next,false)}">›</a></div></div>
      <div class="calendar-grid">${weekday.map(day => `<span class="calendar-weekday">${day}</span>`).join('')}${cells}</div>
      <div class="calendar-footer"><a class="action" href="${agendaUrl(today,false)}">Hoje</a><a class="action" href="${agendaUrl(selected,true)}">Ver semana</a></div></section>
    <section class="panel"><div class="panel-head"><div><h2>${week ? 'Semana de ' + dateBR(weekStart) + ' a ' + dateBR(weekEnd) : 'Pedidos de ' + dateBR(selected)}</h2>
      <p>${daily.length} agendado(s) · ${open.length} em aberto</p></div>
      <div class="links">${week ? `<a class="action" href="${agendaUrl(addDays(selected,-7),true)}">Semana anterior</a>
      <a class="action" href="${agendaUrl(addDays(selected,7),true)}">Próxima semana</a>` : ''}</div></div>
      ${daily.length ? daily.map(orderRow).join('') : blank('Sem pedidos para este período','Selecione outro dia ou consulte a semana.')}
      ${totals.size ? `<div class="agenda-production"><h3>Itens dos pedidos em aberto</h3><ul>${[...totals.values()].map(item => `<li>${item.amount} × ${e(item.name)}</li>`).join('')}</ul></div>` : ''}</section></div>
    <section class="panel agenda-late" id="atrasados"><div class="panel-head"><h2>Pedidos atrasados</h2></div>
      ${late.length ? late.map(orderRow).join('') : '<p class="insight-empty">Nenhum pedido em aberto passou do horário combinado.</p>'}</section>`;
}

export function backupPanel() {
  return `<section class="panel editor access-panel"><h2>Backup e restauração</h2>
    <p>Baixe uma cópia com clientes, pedidos, orçamentos, catálogo, usuários e configurações. Guarde o arquivo em um local seguro.</p>
    <div class="links"><a class="button secondary" href="/backup">Baixar backup</a>
    <a class="action" href="/backup?anterior=1">Baixar cópia anterior à última restauração</a></div>
    <form class="form" id="backup-restore" method="post" action="/backup" data-confirm="Substituir os dados atuais pelos dados do arquivo? Uma cópia de segurança será guardada neste computador.">
      <label class="wide">Arquivo de backup (.json)<input type="file" name="arquivo" accept=".json,application/json" required></label>
      ${input('Sua senha de administrador', 'password', '', 'type="password" required autocomplete="current-password"')}
      <div class="form-actions wide"><button class="action danger" type="submit">Restaurar backup</button></div>
      <p id="backup-result" class="wide" role="status"></p>
    </form></section>`;
}
