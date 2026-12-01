import { purchasePie } from './purchase-views.js';
import { balance, billable, businessDate, gross, hasFullCost, orderCost, legacyMethod, monthData, orderPayments, paymentMethods, received, reportData, reportTotals } from './finance.js';
import { badge, blank, brl, dateBR, e, input, option, options, select, statuses } from './ui.js';

const metric = (icon, label, value, tone, detail = '') => `<article class="metric">
  <span class="metric-icon ${tone}" aria-hidden="true">${icon}</span><span>${label}</span><strong>${value}</strong>
  ${detail ? `<small>${detail}</small>` : ''}</article>`;

export function orderFilters(params, page) {
  const value = name => params.get(name) || '';
  const report = page === 'relatorios';
  const history = value('historico') === '1';
  return `<form class="filters no-print" action="/${page}${report ? '#resultado' : ''}" method="get">
    ${history && !report ? '<input type="hidden" name="historico" value="1">' : ''}
    ${report ? '<input type="hidden" name="gerado" value="1">' : ''}
    ${report ? select('Relatório', 'tipo', [
      option('vendas', 'Vendas por data do pedido', value('tipo') || 'vendas'),
      option('agenda', 'Pedidos por data agendada', value('tipo')),
      option('concluidos', 'Pedidos por data de conclusão', value('tipo')),
      option('recebimentos', 'Recebimentos por data do pagamento', value('tipo'))
    ].join('')) : ''}
    ${input('Procurar', 'busca', value('busca'), 'type="search" placeholder="Cliente, pedido ou produto"')}
    ${report ? input('Produto', 'produto', value('produto'), 'type="search" placeholder="Nome do produto"') : ''}
    ${input('Data inicial', 'de', value('de'), 'type="date"')}
    ${input('Data final', 'ate', value('ate'), 'type="date"')}
    ${select('Status', 'status', options(report ? statuses : statuses.filter(s => history === ['Concluído','Cancelado'].includes(s)), value('status')))}
    ${select('Modalidade', 'modalidade', options(['Entrega','Retirada'], value('modalidade')))}
    ${report ? select('Forma de pagamento', 'pagamento', options([...paymentMethods, legacyMethod], value('pagamento'))) : ''}
    <div class="filter-actions"><button>${report ? 'Gerar relatório' : 'Filtrar'}</button><a class="button secondary" href="/${page}${history ? '?historico=1' : ''}">Limpar</a></div>
  </form>`;
}

export function dashboard(list, url) {
  const currentMonth = businessDate().slice(0,7);
  const selection = url.searchParams.get('mes') || '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(selection) && Number(selection.slice(0,4)) > 0 ? selection : currentMonth;
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year < 100 ? year + 400 : year, monthNumber, 0)).getUTCDate();
  const dateParams = `de=${month}-01&ate=${month}-${lastDay}`;
  const name = new Intl.DateTimeFormat('pt-BR', { month:'long', year:'numeric', timeZone:'UTC' }).format(new Date(month + '-01T12:00:00Z'));
  const data = monthData(list, month);
  const max = Math.max(1, ...data.movement.flatMap(week => [week.sales, week.receipts]));
  const chart = data.movement.map(week => `<div class="chart-row"><strong>${week.label}</strong>
    <div class="chart-series"><div><meter class="sales-meter" min="0" max="${max}" value="${week.sales}" aria-label="Vendas ${week.label}"></meter><span>${brl(week.sales)}</span></div>
    <div><meter class="cash-meter" min="0" max="${max}" value="${week.receipts}" aria-label="Recebimentos ${week.label}"></meter><span>${brl(week.receipts)}</span></div></div></div>`).join('');
  const rank = (title, content) => `<section class="panel insight"><div class="panel-head"><h2>${title}</h2></div>${content}</section>`;
  return `<section class="dashboard-banner"><div><p class="banner-label">Panorama financeiro</p><h2>${e(name)}</h2>
    <p>${data.agenda.length} pedido(s) agendado(s) no mês · ${data.sales.filter(order => order.status === 'Concluído').length} venda(s) do mês concluída(s)</p></div>
    <form class="period" action="/dashboard" method="get">${input('Mês de referência','mes',month,'type="month" required')}<button class="secondary">Aplicar</button></form></section>
    <div class="metrics dashboard-metrics">
      ${metric('▤','Vendas registradas',data.sales.length,'pink','Pedidos do mês, exceto cancelados')}
      ${metric('R$','Faturamento líquido',brl(data.revenue),'peach',`Bruto ${brl(data.gross)} antes dos descontos`)}
      ${metric('↓','Recebimentos do mês',brl(data.received),'mint','Pela data de cada pagamento')}
      ${metric('◷','A receber',brl(data.outstanding),'soft','Saldo atual das vendas do mês')}
    </div>
    <div class="dashboard-grid">
      <section class="panel movement"><div class="panel-head"><div><h2>Movimentação do mês</h2><p>Vendas líquidas e entradas por semana</p></div>
      <a class="action" href="/relatorios?${e(dateParams)}">Ver relatório</a></div>
      <div class="chart"><div class="chart-legend"><span>Vendas</span><span>Recebimentos</span></div>${chart}</div></section>
      ${rank('Recebimentos por forma', data.byMethod.size ? `<ul class="rank-list">${[...data.byMethod].sort((a,b) => b[1]-a[1]).map(([method, amount]) =>
        `<li><span>${e(method)}</span><strong>${brl(amount)}</strong></li>`).join('')}</ul>` : '<p class="insight-empty">Sem pagamentos datados neste mês.</p>')}
      ${rank('Produtos mais vendidos', data.products.length ? `<ol class="rank-list">${data.products.map(product =>
        `<li><span>${e(product.name)}<small>${brl(product.value)} em itens</small></span><strong>${product.quantity} un.</strong></li>`).join('')}</ol>` : '<p class="insight-empty">Os produtos aparecem conforme as vendas são registradas.</p>')}
      ${purchasePie(list,month,dateParams)}
      ${rank('Agenda do mês', data.agenda.length ? `<ul class="rank-list">${[...data.agenda].sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start)).slice(0,5).map(order =>
        `<li><a class="text-link" href="/pedidos?ficha=${order.id}">#${order.id} · ${dateBR(order.date)} às ${e(order.start)}</a>${badge(order.status)}</li>`).join('')}</ul>` : '<p class="insight-empty">Sem entregas ou retiradas agendadas para o mês.</p>')}
    </div>`;
}

export function reports(list, url, company) {
  const data = reportData(list, url.searchParams);
  const totals = reportTotals(data);
  const cash = data.axis === 'recebimentos';
  const rated = cash ? [] : data.entries.map(entry => entry.order).filter(order => billable(order) && hasFullCost(order));
  const margin = rated.reduce((sum,order) => sum + order.total - orderCost(order),0);
  const titles = { concluidos:'Pedidos por data de conclusão', vendas:'Vendas por data do pedido', agenda:'Pedidos por data agendada', recebimentos:'Recebimentos por data do pagamento' };
  const params = new URLSearchParams(url.searchParams);
  params.delete('gerado');
  params.set('formato','csv');
  const from = url.searchParams.get('de');
  const to = url.searchParams.get('ate');
  const period = from && to ? `${dateBR(from)} a ${dateBR(to)}`
    : from ? `Desde ${dateBR(from)}` : to ? `Até ${dateBR(to)}` : 'Todo o período';
  return `<section class="panel report-controls no-print"><div class="panel-head"><h2>Filtros do relatório</h2><div class="links"><a class="action" href="/relatorios?tipo=orcamentos">Orçamentos perdidos</a>
    <a class="action" href="/relatorios?tipo=compras">Gastos com insumos</a></div></div>
    ${orderFilters(url.searchParams,'relatorios')}</section>
    <section class="panel report-result" id="resultado" aria-labelledby="report-title">
    ${data.error ? `<p class="notice error report-message" role="alert">${e(data.error)}</p>` :
      url.searchParams.has('gerado') ? `<p class="notice report-message no-print" role="status">Relatório gerado · ${data.entries.length} registro(s) encontrado(s).</p>` : ''}
    <div class="panel-head"><div><h2 id="report-title">${titles[data.axis]}</h2>
    ${company.legalName || company.tradeName || company.cnpj ? `<p>${e(company.legalName || company.tradeName)}${company.cnpj ? ' · CNPJ ' + e(company.cnpj) : ''}</p>` : ''}
    <p>Período: ${e(period)} · ${data.entries.length} registro(s)</p></div>
    ${data.entries.length ? `<div class="links no-print"><a class="button secondary" href="/relatorios?${e(params)}">↓ Baixar CSV</a><button type="button" class="secondary" id="print">Imprimir / PDF</button></div>` : ''}</div>
    <div class="report-totals">
    ${cash ? metric('↓','Total recebido',brl(totals.received),'mint') :
      metric('R$','Valor bruto',brl(totals.gross),'peach') + metric('R$','Faturamento líquido',brl(totals.net),'pink') +
      metric('↓','Recebido nos pedidos',brl(totals.received),'mint') + metric('◷','Saldo a receber',brl(totals.balance),'soft')}</div>
    ${!cash && rated.length ? `<p class="report-note"><strong>Margem estimada ${brl(margin)}</strong> · ${rated.length} pedido(s) com custos completos.</p>` : ''}
    <p class="report-note muted">${data.axis === 'concluidos' ? 'Pedidos antigos sem data de conclusão usam a data agendada. ' : ''}${cash ? 'Recebimentos de pedidos cancelados são indicados pelo status. Sinais antigos sem data aparecem apenas quando o período está em aberto.' : 'Os totais excluem pedidos cancelados. O filtro de pagamento considera a forma combinada ou recebida; os valores exibem o pedido inteiro.'}</p>
    ${data.entries.length ? `<div class="table-scroll"><table><thead><tr><th>Data</th><th>Pedido / cliente</th><th>Status</th>
    ${cash ? '<th>Forma / tipo</th><th>Valor recebido</th>' : '<th>Produtos</th><th>Forma(s)</th><th>Total</th><th>Recebido</th><th>Saldo</th><th>Margem estimada</th>'}</tr></thead><tbody>
    ${data.entries.map(({order,customer,date,payment}) => `<tr><td class="report-date">${dateBR(date)}</td><td><a class="text-link" href="/pedidos?ficha=${order.id}">#${order.id}</a><br>${e(customer?.name)}</td><td>${badge(order.status)}</td>
    ${cash ? `<td>${e(payment.method)}<br><small>${e(payment.type)}</small></td><td class="report-money"><strong>${brl(payment.amount)}</strong></td>` :
      `<td>${e(order.items.map(item => item.quantity + ' × ' + item.name).join(', '))}</td>
      <td>${order.expectedPayment ? `<small>Combinada: ${e(order.expectedPayment)}</small>` : ''}
      ${e([...new Set(orderPayments(order).map(item => item.method))].join(', ') || (order.expectedPayment ? '' : '—'))}</td>
      <td class="report-money">${brl(order.total)}${order.discount ? `<small>Bruto ${brl(gross(order))}</small>` : ''}</td>
      <td class="report-money">${brl(received(order))}</td><td class="report-money">${brl(balance(order))}</td>
      <td class="report-money">${billable(order) && hasFullCost(order) ? brl(order.total - orderCost(order)) : '—'}</td>`}</tr>`).join('')}</tbody></table></div>` :
    blank('Nenhum registro encontrado', cash ? 'Confira o período e se há pagamentos registrados nos pedidos.' : 'Experimente ajustar os filtros ou o período.')}</section>`;
}
