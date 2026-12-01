import { balance, orderExtras, orderPayments, received } from './finance.js';
import { blank, brand, brl, dateBR, e, fillingText, option, select } from './ui.js';

const details = [
  ['Kit personalizado','kitName'], ['Tema','theme'], ['Fatias','slices'], ['Cores','colors'],
  ['Dedicatória','dedication'], ['Observações','notes']
];

function compactOrder(order, client, company) {
  const payments = orderPayments(order);
  return `<article class="compact-order">
    <header class="compact-order-head">${brand(company.logo)}<div>
      <h2>Pedido #${order.id} · ${e(company.tradeName || 'Delícias da Li')}</h2>
      ${company.legalName || company.cnpj ? `<p>${e(company.legalName)}${company.cnpj ? ' · CNPJ ' + e(company.cnpj) : ''}</p>` : ''}
    </div></header>
    <p><strong>Cliente</strong> ${e(client?.name)}${client?.phone ? ' · +' + e(client.phone) : ''}</p>
    <p><strong>${e(order.method)}</strong> ${dateBR(order.date)} às ${e(order.start)}${order.end ? ' até ' + e(order.end) : ''}
      ${order.address ? ' · ' + e(order.address) : ''}</p>
    ${fillingText(order) ? `<p><strong>Recheios</strong> ${e(fillingText(order))}</p>` : ''}
    ${details.some(([,key]) => order[key]) ? `<ul class="compact-details">${details.filter(([,key]) => order[key]).map(([label,key]) =>
      `<li><strong>${label}</strong> ${e(order[key])}</li>`).join('')}</ul>` : ''}
    <table class="compact-items"><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>
      ${order.items.map(item => `<tr><td>${e(item.name)}</td><td>${item.quantity}</td><td>${brl(item.price)}</td><td>${brl(item.price * item.quantity)}</td></tr>`).join('')}
    </tbody></table>
    <div class="compact-summary">
      <div>
        <p>Itens ${brl(order.subtotal)} · Acréscimos ${brl(orderExtras(order))} · Entrega ${brl(order.fee)} · Desconto ${brl(order.discount)}</p>
        ${order.expectedPayment ? `<p>Forma combinada · ${e(order.expectedPayment)}</p>` : ''}
        <p><strong>Total ${brl(order.total)}</strong> · Recebido ${brl(received(order))} · <strong>Saldo ${brl(balance(order))}</strong></p>
        ${payments.length ? `<ul class="compact-details">${payments.map(payment =>
          `<li>${dateBR(payment.date)} · ${e(payment.type)} · ${e(payment.method)} · ${brl(payment.amount)}</li>`).join('')}</ul>` : ''}
      </div>
      ${company.showPix && (company.pixQr || company.pixKey) ? `<div class="compact-pix">
        ${company.pixQr ? `<img src="${e(company.pixQr)}" alt="QR Code para pagamento via Pix">` : ''}
        <div><strong>Pix</strong>${company.pixKey ? `<p>${e(company.pixKey)}</p>` : ''}
        ${company.pixHolder ? `<p>${e(company.pixHolder)}</p>` : ''}</div>
      </div>` : ''}
    </div>
  </article>`;
}

export function printOrderSheet(list, get, url, company) {
  const id = Number(url.searchParams.get('ficha'));
  const order = get('pedidos',id);
  if (!order) return blank('Pedido não encontrado','Volte à lista e selecione a ficha de um pedido.');
  const double = url.searchParams.get('papel') === 'a4-duplo';
  const secondId = Number(url.searchParams.get('segundo'));
  const second = double && secondId ? get('pedidos',secondId) : order;
  const client = item => get('clientes',item.customerId);
  const otherOrders = list('pedidos').filter(item => item.id !== id)
    .sort((a,b) => b.date.localeCompare(a.date) || b.id - a.id);
  return `<section class="panel editor print-options no-print">
    <div class="card-head"><div><h2>Impressão da ficha #${id}</h2><p class="muted">Escolha o formato e confira a prévia abaixo.</p></div>
      <a class="action" href="/pedidos?ficha=${id}">Voltar à ficha</a></div>
    <form class="form" action="/pedidos" method="get">
      <input type="hidden" name="ficha" value="${id}">
      ${select('Formato','papel',option('a5','A5 · uma ficha',double ? '' : 'a5') + option('a4-duplo','A4 · duas fichas',double ? 'a4-duplo' : ''))}
      ${select('Segunda ficha (somente no A4)','segundo',option('','Repetir o mesmo pedido',secondId || '') +
        otherOrders.map(item => option(item.id,`#${item.id} · ${client(item)?.name || 'Cliente'} · ${dateBR(item.date)}`,secondId)).join(''))}
      <div class="form-actions wide"><button type="submit" class="secondary">Atualizar prévia</button>
        ${second ? '<button type="button" id="print">Imprimir / PDF</button>' : ''}</div>
    </form>
    <small>${double ? 'Use folha A4, layout Retrato e 1 página por folha.' : 'Use folha A5 e layout Paisagem.'}
      Desative os cabeçalhos e rodapés do navegador. Pedidos longos podem ocupar mais de uma página.</small>
  </section>
  ${second ? `<div class="print-orders ${double ? 'print-order-double' : 'print-order-a5'}">
    ${compactOrder(order,client(order),company)}${double ? compactOrder(second,client(second),company) : ''}</div>` :
    '<p class="notice error" role="alert">O segundo pedido está indisponível. Escolha outro ou repita o primeiro.</p>'}`;
}

const orderListFilters = ['historico','busca','status','modalidade','de','ate'];

export function orderPrintControls(params, customerId) {
  return `<form id="order-print-select" class="order-print-select no-print" action="/pedidos" method="get">
    <input type="hidden" name="papel" value="a4-lote">
    ${customerId ? `<input type="hidden" name="clienteHistorico" value="${customerId}">` : ''}
    ${orderListFilters.filter(name => params.has(name)).map(name => `<input type="hidden" name="${name}" value="${e(params.get(name))}">`).join('')}
    <span>Marque os pedidos que deseja imprimir.</span>
    <button type="submit" class="secondary">Imprimir selecionados em A4</button>
  </form>`;
}
export const orderPrintHead = '<th class="order-select-cell no-print"><input type="checkbox" id="select-all-orders" aria-label="Selecionar todos os pedidos exibidos"></th>';
export const orderPrintCell = id => `<td class="order-select-cell no-print"><input type="checkbox" form="order-print-select" name="pedido" value="${id}" aria-label="Selecionar pedido #${id}"></td>`;

export function printOrderBatch(get, url, company) {
  const params = url.searchParams;
  const filters = new URLSearchParams();
  for (const name of orderListFilters) {
    if (params.has(name)) filters.set(name,params.get(name));
  }
  const customerId = Number(params.get('clienteHistorico'));
  if (Number.isSafeInteger(customerId) && customerId > 0) filters.set('pedidos',customerId);
  const returnUrl = (filters.has('pedidos') ? '/clientes' : '/pedidos') + (filters.size ? '?' + filters.toString() : '');
  const ids = [...new Set(params.getAll('pedido').map(id => /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) ? Number(id) : null))];
  const orders = ids.map(id => id ? get('pedidos',id) : null);
  const unavailable = orders.some(order => !order);
  const sheetCount = Math.ceil(orders.length / 2);
  const sheets = [];
  if (!unavailable) {
    for (let index = 0; index < orders.length; index += 2) {
      const pair = orders.slice(index,index + 2);
      sheets.push(`<section class="print-sheet" aria-label="Folha ${sheets.length + 1}">
        ${pair.map(order => compactOrder(order,get('clientes',order.customerId),company)).join('')}</section>`);
    }
  }
  return `<section class="panel editor print-options no-print"><div class="card-head">
    <div><h2>Pedidos selecionados para impressão</h2>
    ${sheets.length ? `<p>${orders.length} pedido(s) · ${sheetCount} folha(s) A4, para fichas compactas.</p>` : ''}</div>
    <div class="links"><a class="action" href="${e(returnUrl)}">Voltar à seleção</a>
    ${sheets.length ? '<button type="button" id="print">Imprimir / PDF</button>' : ''}</div></div>
    <small>Use A4, layout Retrato e 1 página por folha. Desative os cabeçalhos e rodapés. Pedidos longos podem ocupar páginas adicionais.</small></section>
    ${sheets.length ? `<div class="print-orders print-order-double">${sheets.join('')}</div>` :
      `<p class="notice error" role="alert">${unavailable ? 'Há pedidos indisponíveis na seleção. Volte e selecione novamente.' : 'Marque os pedidos na lista para imprimir.'}</p>`}`;
}
