import { balance, orderPayments, received } from './finance.js';
import { blank, brand, brl, dateBR, e, option, select } from './ui.js';

const details = [
  ['Kit personalizado','kitName'], ['Tema','theme'], ['Fatias','slices'], ['Cores','colors'],
  ['Dedicatória','dedication'], ['Recheio','filling'], ['Observações','notes']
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
    ${details.some(([,key]) => order[key]) ? `<ul class="compact-details">${details.filter(([,key]) => order[key]).map(([label,key]) =>
      `<li><strong>${label}</strong> ${e(order[key])}</li>`).join('')}</ul>` : ''}
    <table class="compact-items"><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>
      ${order.items.map(item => `<tr><td>${e(item.name)}</td><td>${item.quantity}</td><td>${brl(item.price)}</td><td>${brl(item.price * item.quantity)}</td></tr>`).join('')}
    </tbody></table>
    <div class="compact-summary">
      <div>
        <p>Itens ${brl(order.subtotal)} · Acréscimos ${brl(order.extra)} · Entrega ${brl(order.fee)} · Desconto ${brl(order.discount)}</p>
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
