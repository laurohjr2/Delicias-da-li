import { confirmPurchaseDeletion, purchaseEditor, purchaseNotes, purchasesPage, purchasesReport } from './purchase-views.js';
import { orderPrintCell, orderPrintControls, orderPrintHead, printOrderBatch, printOrderSheet } from './print-views.js';
import { fillings } from './catalog.js';

import { e, brl, decimal, fillingText, dateBR, option, options, input, money, area, select, checkbox, blank, badge, maps, whatsapp, brand, editLink, statuses } from './ui.js';
import { balance, completionDate, costFields, hasFullCost, orderCost, orderExtras, orderFillings, productCost, received, orderPayments, paymentMethods, paymentTypes, matchesOrder, searchKey, within, isDate, businessDate } from './finance.js';
import { agenda, backupPanel, orderMessages } from './operation-views.js';
import { can, loyaltyBalance, permissionFields } from './operations.js';
import { lossReasons } from './sales-tools.js';
import { ingredientFields, ingredientList, lostQuotes, proofPage, recipeFields, sharedMenu, shoppingPage } from './sales-views.js';
import { dashboard, reports, orderFilters } from './commerce-views.js';

export { statuses };
const labels = { dashboard:'Dashboard', agenda:'Agenda', compras:'Insumos e compras', pedidos:'Pedidos', orcamentos:'Orçamentos', clientes:'Clientes', catalogo:'Kits e produtos', relatorios:'Relatórios', usuarios:'Usuários', configuracoes:'Configurações' };
const icons = { dashboard:'◈', agenda:'▦', compras:'☷', pedidos:'▤', orcamentos:'≡', clientes:'♙', catalogo:'◇', relatorios:'▥', usuarios:'♧', configuracoes:'⚙' };

function editor(page, title, id, contents, back = '/' + page) {
  return `<section class="panel editor"><h2>${title}</h2><form method="post" action="/${page}" class="form">
    <input type="hidden" name="id" value="${id || ''}">${contents}
    <div class="form-actions wide"><a class="button secondary" href="${back}">Voltar</a><button>Salvar</button></div>
  </form></section>`;
}

function customers(list, edit, record, company, url, body) {
  if (edit) return editor('clientes', record.id ? 'Editar cliente' : 'Novo cliente', record.id,
    input('Nome','name',record.name,'required maxlength="120"') +
    input('Telefone com DDD','phone',record.phone,'type="tel" required') +
    area('Endereços completos (um por linha)','addresses',record.addresses?.join('\n')) +
    area('Observações','notes',record.notes) + checkbox('Cliente fidelidade','loyalty',record.loyalty));
  const focused = Number(url.searchParams.get('fidelidade') || body?.get('id'));
  const query = url.searchParams.get('busca')?.trim().slice(0,200) || '';
  const wordKey = value => searchKey(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const words = wordKey(query).split(' ').filter(Boolean);
  const phone = /^[+\d().\s-]+$/.test(query) ? query.replace(/\D/g,'') : '';
  const entries = list('clientes');
  const shown = query ? entries.filter(item => (phone && item.phone.replace(/\D/g,'').includes(phone))
    || (words.length && [item.name,...item.addresses].some(value => {
      const key = wordKey(value);
      return words.every(word => key.includes(word));
    }))) : entries;
  const orders = shown.some(item => item.loyalty) ? list('pedidos').filter(item => item.status === 'Concluído') : [];
  const threshold = company.loyaltyThreshold || 5;
  return `<section class="panel"><div class="panel-head"><h2>Clientes cadastrados</h2><span class="count">${query ? `${shown.length} de ${entries.length}` : entries.length}</span></div>
  <form class="filters customer-search" role="search" method="get" action="/clientes">
    ${input('Pesquisar cliente','busca',query,'type="search" maxlength="200" placeholder="Nome, telefone ou endereço"')}
    <div class="filter-actions"><button>Buscar</button>${query ? `<a class="button secondary" href="/clientes">Limpar</a>` : ''}</div>
  </form>
  ${shown.length ? `<div class="cards">${shown.map(item => {
    const rewards = item.loyalty ? loyaltyBalance(item,orders,threshold) : null;
    return `<article class="card"><div class="card-head"><h3>${e(item.name)}</h3>${item.loyalty ? badge('Fidelidade') : ''}</div>
      <div class="muted">+${e(item.phone)}</div>
      ${item.addresses.map(address => `<p>${e(address)} · ${maps(address)}</p>`).join('')}
      ${item.notes ? `<p class="muted">${e(item.notes)}</p>` : ''}
      <div class="links">${whatsapp(item.phone)} ${editLink('clientes',item.id)} <a class="action" href="/clientes?pedidos=${item.id}">Histórico de pedidos</a></div>
      ${rewards ? `<details class="customer-loyalty" ${focused === item.id ? 'open' : ''}><summary>Fidelidade · ${rewards.available} benefício(s)</summary>
        <p>${rewards.completed} compra(s) concluída(s)</p>
        <small>Meta de 1 benefício a cada ${threshold} compras. Registre o desconto, quando houver, no próprio pedido.</small>
        ${rewards.history.length ? `<h4>Histórico de resgates</h4><ul>${rewards.history.map(row => `<li>${dateBR(row.date)} · ${e(row.note)}</li>`).join('')}</ul>` : ''}
        ${rewards.available ? `<form class="reward-form" method="post" action="/clientes?fidelidade=${item.id}">
          <input type="hidden" name="id" value="${item.id}"><input type="hidden" name="action" value="resgatar">
          ${input('Benefício utilizado','benefit',focused === item.id ? body?.get('benefit') : '', 'required maxlength="160"')}
          <button class="secondary">Registrar resgate</button></form>` : ''}</details>` :
        `<form class="customer-loyalty" method="post" action="/clientes"><input type="hidden" name="id" value="${item.id}">
          <button class="action" name="action" value="ativar-fidelidade">Ativar fidelidade</button></form>`}</article>`;
  }).join('')}</div>` : query ? blank('Nenhum cliente encontrado','Tente outro nome, telefone ou endereço.') :
    blank('Nenhum cliente nesta lista', 'Cadastre um cliente para começar a registrar pedidos.')}</section>`;
}

function customerHistory(list, get, url) {
  const client = get('clientes',Number(url.searchParams.get('pedidos')));
  if (!client) return blank('Cliente não encontrado','Volte à lista de clientes e abra o histórico pelo cadastro.');
  const params = url.searchParams;
  const from = params.get('de');
  const to = params.get('ate');
  const invalidPeriod = (from && !isDate(from)) || (to && !isDate(to)) || (from && to && from > to);
  const orders = invalidPeriod ? [] : list('pedidos').filter(order => order.customerId === client.id
    && matchesOrder(order,client,params) && within(order.date,from,to))
    .sort((a,b) => (b.date + b.start).localeCompare(a.date + a.start) || b.id - a.id);
  const payable = orders.filter(order => order.status !== 'Cancelado');
  const total = payable.reduce((sum,order) => sum + order.total,0);
  const outstanding = payable.reduce((sum,order) => sum + balance(order),0);
  return `<section class="panel"><div class="panel-head"><div><h2>Histórico de pedidos · ${e(client.name)}</h2>
      <p>${orders.length} pedido(s) · Total ${brl(total)} · Saldo ${brl(outstanding)}</p>
      <small>Pedidos cancelados ficam fora dos totais. O período usa a data agendada.</small></div>
      <div class="links"><a class="action" href="/clientes">Voltar aos clientes</a>
        <a class="action" href="/pedidos?cliente=${client.id}">Ver consolidado</a></div></div>
    <form method="get" action="/clientes" class="filters no-print"><input type="hidden" name="pedidos" value="${client.id}">
      ${input('Buscar pedido ou produto','busca',params.get('busca'),'type="search"')}
      ${input('Agendado desde','de',from,'type="date"')}${input('Agendado até','ate',to,'type="date"')}
      ${select('Status','status',options(statuses,params.get('status')))}
      <div class="filter-actions"><button>Filtrar</button><a class="button secondary" href="/clientes?pedidos=${client.id}">Limpar</a></div></form>
    ${invalidPeriod ? '<p class="notice error report-message" role="alert">Informe um período válido.</p>' :
      orders.length ? `${orderPrintControls(params,client.id)}<div class="table-scroll"><table><thead><tr>
        ${orderPrintHead}<th>Pedido e itens</th><th>Data agendada</th><th>Status</th><th>Total</th><th>Saldo</th><th>Ficha</th>
      </tr></thead><tbody>${orders.map(order => `<tr>${orderPrintCell(order.id)}
        <td><strong>#${order.id}</strong><small>${e(order.items.map(item => item.quantity + ' × ' + item.name).join(' · '))}</small></td>
        <td>${dateBR(order.date)} às ${e(order.start)}<small>${e(order.method)}</small></td><td>${badge(order.status)}</td>
        <td>${brl(order.total)}</td><td>${brl(balance(order))}</td>
        <td><a class="action" href="/pedidos?ficha=${order.id}">Ver ficha</a></td></tr>`).join('')}</tbody></table></div>` :
      blank('Nenhum pedido encontrado','Os pedidos do cliente aparecem aqui conforme os filtros selecionados.')}</section>`;
}

function catalogDeleteLink(item) {
  return `<a class="action danger" href="/catalogo?excluir=${item.id}">Excluir ${item.category === 'Kits' ? 'kit' : 'produto'}</a>`;
}
function confirmCatalogDeletion(item) {
  if (!item) return blank('Item não encontrado','O kit ou produto pode já ter sido excluído.');
  return `<section class="panel editor"><h2>Excluir ${item.category === 'Kits' ? 'kit' : 'produto'}?</h2>
    <p><strong>${e(item.name)}</strong> · ${brl(item.price)}</p>
    <p>O item sairá do catálogo, do cardápio e das opções de novos pedidos. Os pedidos e orçamentos que já usam o item serão preservados.</p>
    <form class="links" method="post" action="/catalogo?excluir=${item.id}">
      <input type="hidden" name="id" value="${item.id}">
      <a class="button secondary" href="/catalogo">Voltar ao catálogo</a>
      <button class="action danger" name="action" value="excluir">Confirmar exclusão</button>
    </form></section>`;
}

function products(list, edit, record, url, user) {
  if (edit) return editor('catalogo', record.id ? 'Editar produto' : 'Novo produto ou kit', record.id,
    input('Nome','name',record.name,'required') + input('Categoria','category',record.category,'required list="categories"') +
    '<datalist id="categories"><option>Kits</option><option>Bolos</option><option>Doces</option><option>Salgados</option><option>Ornamentos</option></datalist>' +
    money('Preço unitário (R$)','price',record.price) + checkbox('Disponível para pedidos','active',record.active ?? true) +
    area('Descrição e composição','description',record.description) +
    `<fieldset class="wide form-section"><legend>Custo unitário estimado</legend>${Object.entries(costFields).map(([key,label]) =>
      input(label + ' (R$)',key,record.costs ? decimal(record.costs[key]) : '','inputmode="decimal" placeholder="0,00"')).join('')}
    <small>Deixe todos em branco se ainda desconhece o custo.</small></fieldset>` +
    recipeFields(list('ingredientes'),record.recipe) +
    `<fieldset class="wide"><legend>Foto para o cardápio</legend>${imagePicker('menuPhoto',record.menuPhoto,'Foto do produto','reference-image','Sem foto cadastrada.')}</fieldset>`) +
    (record.id && user.role === 'admin' ? `<div class="access-panel">${catalogDeleteLink(record)}</div>` : '');
  const entries = list('catalogo');
  const params = url.searchParams;
  const category = params.get('categoria') || '';
  const query = searchKey(params.get('busca'));
  const availability = params.get('disponibilidade');
  const shown = entries.filter(item => (!category || item.category === category)
    && (!query || searchKey(item.name + ' ' + item.description).includes(query))
    && (availability !== 'ativos' || item.active) && (availability !== 'inativos' || !item.active));
  return `<section class="panel"><div class="panel-head"><h2>Catálogo</h2><div class="links"><a class="action" href="/cardapio">Cardápio compartilhável</a><span class="count">${shown.length} de ${entries.length}</span></div></div>
    <form class="filters catalog-filters" method="get" action="/catalogo">
      ${input('Pesquisar produto', 'busca', params.get('busca'), 'type="search" placeholder="Nome ou composição"')}
      ${select('Categoria','categoria',options([...new Set(entries.map(item => item.category))],category,'Todas'))}
      ${select('Disponibilidade','disponibilidade',option('','Todos',availability) + option('ativos','Ativos',availability) + option('inativos','Inativos',availability))}
      <div class="filter-actions"><button>Buscar</button><a class="button secondary" href="/catalogo">Limpar</a></div>
    </form>
    ${shown.length ? `<div class="cards">${shown.map(item => `<article class="card">
    <div class="card-head"><span class="badge">${e(item.category)}</span><strong class="price">${brl(item.price)}</strong></div>
    <h3>${e(item.name)}</h3><p class="muted">${e(item.description)}</p>
    ${can(user,'finance') && item.costs ? `<small>Custo ${brl(productCost(item.costs))} · Margem unitária ${brl(item.price - productCost(item.costs))}</small>` : ''}
    <div class="links">${can(user,'prices') ? editLink('catalogo', item.id) : ''}${user.role === 'admin' ? catalogDeleteLink(item) : ''}${item.active ? '' : badge('Inativo')}</div></article>`).join('')}</div>`
    : blank('Nenhum produto encontrado', 'Ajuste a pesquisa ou limpe os filtros.')}</section>`;
}

function userActivity(account, user) {
  if (!account.id) return '';
  if (account.id === user.id) return '<small>Sua conta · somente outro administrador pode inativá-la.</small>';
  return `<form method="post" action="/usuarios" ${account.active ? 'data-confirm="Inativar esta conta e encerrar suas sessões?"' : ''}>
    <input type="hidden" name="id" value="${account.id}">
    <button class="action ${account.active ? 'danger' : 'activate'}" name="action" value="${account.active ? 'inativar' : 'ativar'}">
      ${account.active ? 'Inativar usuário' : 'Reativar usuário'}</button></form>`;
}
function users(list, get, edit, record, user) {
  if (edit) return editor('usuarios', record.id ? 'Editar usuário' : 'Novo usuário', record.id,
    input('Nome','name',record.name,'required') + input('E-mail','email',record.email,'type="email" required') +
    input(record.id ? 'Nova senha (opcional)' : 'Senha','password','','type="password" minlength="8" maxlength="128" autocomplete="new-password"' + (record.id ? '' : ' required')) +
    select('Perfil','role', option('operador','Operador',record.role) + option('admin','Administrador',record.role)) +
    checkbox('Usuário ativo','active',record.active ?? true) +
    `<fieldset class="wide form-section"><legend>Permissões do operador</legend><input type="hidden" name="permissionsForm" value="1">
      ${Object.entries(permissionFields).map(([key,label]) => checkbox(label,key,record.permissions?.[key] !== false)).join('')}
      <small>Administradores têm acesso completo.</small></fieldset>`) +
    (record.id ? `<section class="panel editor access-panel"><h2>Acesso ao sistema</h2>${userActivity(get('usuarios',record.id),user)}</section>` : '');
  return `<section class="panel"><div class="panel-head"><div><h2>Contas de acesso</h2>
    <p>Use Inativar usuário para suspender o acesso e encerrar as sessões da conta.</p></div></div><div class="cards">${list('usuarios').map(item => `<article class="card"><div class="card-head">
    <h3>${e(item.name)}</h3>${badge(item.active ? 'Ativo' : 'Inativo')}</div><p>${e(item.email)}</p>
    <p class="muted">${item.role === 'admin' ? 'Administrador' : 'Operador'}</p>
    <div class="links">${editLink('usuarios',item.id)}${userActivity(item,user)}</div></article>`).join('')}</div></section>`;
}

function paymentEditor(order) {
  const row = (payment = {}) => `<div class="payment-row">
    ${input('Data do recebimento','paymentDate',payment.date,`type="date" max="${businessDate()}"`)}
    ${select('Forma de pagamento','paymentMethod',options(paymentMethods,payment.method,'Selecione'))}
    ${select('Tipo','paymentType',options(paymentTypes,payment.type,'Selecione'))}
    ${input('Valor (R$)','paymentAmount',payment.rawAmount ?? (payment.amount ? decimal(payment.amount) : ''),'inputmode="decimal" placeholder="0,00"')}
    <button type="button" class="action danger remove-payment" aria-label="Remover pagamento">×</button>
  </div>`;
  return `<fieldset class="wide payment-editor"><legend>Pagamentos recebidos</legend>
    <p class="muted">Registre o sinal e os demais valores após o recebimento. É possível usar formas de pagamento diferentes no mesmo pedido.</p>
    ${order.deposit > 0 ? `<div class="notice">Sinal antigo: <strong>${brl(order.deposit)}</strong> · sem data e forma de pagamento.
      ${checkbox('Substituir o sinal antigo por um lançamento abaixo','replaceDeposit',order.replaceDeposit)}</div>` : ''}
    ${order.id ? `<p><strong>Último saldo salvo:</strong> ${brl(balance(order))}</p>` : ''}
    <div id="payments">${(order.payments || []).map(payment => row(payment)).join('')}</div>
    <template id="payment-template">${row()}</template>
    <button type="button" class="secondary" id="add-payment">+ Registrar pagamento</button>
  </fieldset>`;
}

function fillingEditor(order) {
  const saved = orderFillings(order);
  const row = (filling = {}) => `<div class="filling-row">
    ${input('Recheio','fillingName',filling.name,'list="filling-options" maxlength="2000" placeholder="Ex.: Nozes"')}
    ${input('Acréscimo (R$)','fillingAmount',filling.rawAmount ?? decimal(filling.amount),'inputmode="decimal"')}
    <button type="button" class="action danger" data-remove-filling aria-label="Remover recheio">×</button></div>`;
  return `<fieldset class="wide"><legend>Recheios</legend>
    <input type="hidden" name="fillingsForm" value="1">
    <datalist id="filling-options">${fillings.map(value => option(value,value)).join('')}</datalist>
    <div id="filling-items">${(saved.length ? saved : [{}]).map(row).join('')}</div>
    <template id="filling-template">${row()}</template>
    <button type="button" class="secondary" id="add-filling">+ Adicionar recheio</button>
    <small>Informe o valor adicional de cada recheio. Use R$ 0,00 para um recheio sem acréscimo.</small>
    ${order.filling && order.extra > 0 ? `<small>Este pedido já tem ${brl(order.extra)} em outros acréscimos. Se transferir um valor para um recheio, ajuste o campo de outros acréscimos para evitar duplicidade.</small>` : ''}
  </fieldset>`;
}

function orderEditor(list, get, order, page, user, kitBuilder = false) {
  const quote = page === 'orcamentos';
  if (quote && order.status === 'Convertido') return `<section class="panel editor"><h2>Orçamento convertido</h2>
    ${convertedOrderLink(order,get)}</section>`;
  const clients = list('clientes');
  if (!clients.length) return `<section class="panel editor"><h2>Novo pedido</h2><p>Cadastre o cliente antes de criar o pedido.</p><a class="button" href="/clientes?novo=1">Cadastrar cliente</a></section>`;
  const products = list('catalogo');
  const rows = order.items?.length ? order.items : [{quantity:1}];
  const groupedOptions = item => {
    const groups = new Map();
    const available = products.filter(p => p.active || p.id === item.productId);
    if (item.productId && !products.some(product => product.id === item.productId) && item.name) {
      available.push({ id:item.productId, name:item.name, price:item.price, category:'Itens excluídos do catálogo' });
    }
    for (const product of available) {
      const saved = order.items?.find(row => row.productId === product.id);
      const price = saved?.price ?? product.price;
      if (!groups.has(product.category)) groups.set(product.category,[]);
      groups.get(product.category).push(`<option value="${product.id}" data-price="${price}" ${Number(item.productId) === product.id ? 'selected' : ''}>${e(saved?.name || product.name)} · ${brl(price)}</option>`);
    }
    return option('','Selecione um produto',item.productId) +
      [...groups].map(([category,values]) => `<optgroup label="${e(category)}">${values.join('')}</optgroup>`).join('');
  };
  const itemRow = item => `<div class="item-row">
    ${select('Produto','product',groupedOptions(item))}
    ${input('Qtd.','quantity',item.quantity,'type="number" min="1" max="999" required')}
    <button type="button" class="secondary remove-item" aria-label="Remover item">×</button></div>`;
  const title = kitBuilder ? 'Monte seu kit' : quote ? (order.id ? 'Editar orçamento' : 'Novo orçamento') : (order.id ? 'Editar pedido' : 'Novo pedido');
  return editor(page,title,order.id,
    select('Cliente','customerId',option('','Selecione um cliente',order.customerId) + clients.map(c => option(c.id,c.name,order.customerId)).join('')) +
    select('Status','status',(quote ? ['Rascunho','Enviado','Recusado'] : statuses).map(s => option(s,s,order.status)).join('')) +
    (quote ? select('Motivo da perda','lossReason',options(lossReasons,order.lossReason,'Selecione se recusado')) +
      input('Observação da perda','lossNote',order.lossNote,'maxlength="500"') : '') +
    select('Modalidade','method',['Entrega','Retirada'].map(s => option(s,s,order.method)).join('')) +
    `<label>Endereço da entrega<input name="address" list="address-list" value="${e(order.address)}"></label>
      <datalist id="address-list"></datalist><div id="client-addresses" hidden>${clients.map(c => `<span data-client="${c.id}">${e(JSON.stringify(c.addresses))}</span>`).join('')}</div>` +
    input('Data','date',order.date,'type="date" required') + input('Horário','start',order.start,'type="time" required') +
    input('Até (opcional)','end',order.end,'type="time"') +
    `<fieldset class="wide"><legend>${kitBuilder || order.kitName ? 'Composição do kit' : 'Itens da encomenda'}</legend>
      ${input('Nome do kit personalizado (opcional)','kitName',order.kitName ?? (kitBuilder ? 'Kit personalizado' : ''),'maxlength="100"')}
      ${kitBuilder ? '<p class="muted">Escolha o tamanho do bolo no catálogo e adicione doces, salgados ou extras na quantidade desejada. Configure o recheio no campo abaixo.</p>' : ''}<div id="items">${rows.map(itemRow).join('')}</div>
      <template id="item-template">${itemRow({quantity:1})}</template><button type="button" class="secondary" id="add-item">+ Adicionar item</button></fieldset>` +
    input('Tema','theme',order.theme) + input('Fatias','slices',order.slices) + input('Cores','colors',order.colors) +
    input('Dedicatória','dedication',order.dedication) + fillingEditor(order) + area('Observações','notes',order.notes) +
    money('Outros acréscimos (R$)','extra',order.extra) + money('Taxa de entrega (R$)','fee',order.fee) +
    money('Desconto (R$)','discount',order.discount) +
    '<div class="notice wide" id="order-preview" aria-live="polite"><strong>Total estimado:</strong> <output id="order-total"></output></div>' +
    select('Forma de pagamento combinada','expectedPayment',options(paymentMethods,order.expectedPayment,'A definir')) +
    `<fieldset class="wide form-section"><legend>Referências e aprovação do tema</legend>
      ${select('Aprovação pelo cliente','approval',['Pendente','Aprovada','Solicitar ajustes'].map(value => option(value,value,order.approval)).join(''))}
      ${order.approvalDate ? `<small>Aprovação registrada em ${dateBR(order.approvalDate)}.</small>` : ''}
      ${imagePicker('reference',order.reference,'Foto de referência 1','reference-image','Sem imagem.')}
      ${imagePicker('reference2',order.reference2,'Foto de referência 2','reference-image','Sem imagem.')}</fieldset>` +
    (can(user,'finance') ? input('Custo da entrega (R$)','deliveryCost',order.deliveryCost == null ? '' : decimal(order.deliveryCost),'inputmode="decimal" placeholder="Informe o custo real"') : '') +
    (!quote && can(user,'payments') ? paymentEditor(order) : '')) +
    (!quote && order.id && user.role === 'admin' ? `<div class="access-panel">${deleteLink(order)}</div>` : '');
}
function convertedOrderLink(quote, get) {
  if (!Number.isSafeInteger(quote.orderId)) return '<small>Pedido indisponível.</small>';
  return get('pedidos',quote.orderId) ? `<a class="action" href="/pedidos?ficha=${quote.orderId}">Pedido #${quote.orderId}</a>` :
    `<small>Pedido #${quote.orderId} excluído.</small>`;
}

function deleteLink(order) {
  return `<a class="action danger" href="/pedidos?excluir=${order.id}">Excluir pedido</a>`;
}
function confirmOrderDeletion(order, client) {
  if (!order) return blank('Pedido não encontrado','O pedido pode já ter sido excluído.');
  return `<section class="panel editor"><h2>Excluir pedido #${order.id}?</h2>
    <p>${e(client?.name)} · ${dateBR(order.date)} às ${e(order.start)} · ${brl(order.total)}</p>
    <p>Após confirmar, este pedido e seus pagamentos deixarão de aparecer no histórico e nos totais. O pedido também sairá da agenda e da lista de compras.</p>
    <form class="links" method="post" action="/pedidos?excluir=${order.id}">
      <input type="hidden" name="id" value="${order.id}">
      <a class="button secondary" href="/pedidos?ficha=${order.id}">Voltar à ficha</a>
      <button class="action danger" name="action" value="excluir">Confirmar exclusão</button>
    </form></section>`;
}

function quotes(list, get, user) {
  const entries = list('orcamentos').reverse();
  return `<section class="panel"><div class="panel-head"><div><h2>Orçamentos</h2>
    <p>Envie ao cliente. Após a aprovação, converta em pedido com os preços e itens cotados.</p></div>
    <div class="links"><a class="button secondary" href="/orcamentos?novo=1&amp;kit=1">Monte seu kit</a>
    ${can(user,'finance') ? '<a class="action" href="/relatorios?tipo=orcamentos">Orçamentos perdidos</a>' : ''}</div></div>
    ${entries.length ? `<div class="cards">${entries.map(quote => {
      const client = get('clientes',quote.customerId);
      return `<article class="card"><div class="card-head"><h3>#${quote.id} · ${e(client?.name)}</h3>${badge(quote.status)}</div>
        <p>${dateBR(quote.date)} às ${e(quote.start)} · ${brl(quote.total)}</p>
        ${quote.kitName ? `<p><strong>${e(quote.kitName)}</strong></p>` : ''}
        ${quote.status === 'Recusado' ? `<p>Motivo: ${e(quote.lossReason || 'Não informado')}</p>` : ''}
        <p>${e(quote.items.map(item => item.quantity + ' × ' + item.name).join(' · '))}</p>
        <div class="links">${quote.status === 'Convertido' ? convertedOrderLink(quote,get) :
          editLink('orcamentos',quote.id) + orderMessages(quote,client,true)}
        ${['Rascunho','Enviado'].includes(quote.status) ? `<form action="/orcamentos" method="post" data-confirm="Converter o orçamento aprovado em pedido?">
          <input type="hidden" name="id" value="${quote.id}"><button class="action activate" name="action" value="converter">Converter em pedido</button></form>` : ''}</div></article>`;
    }).join('')}</div>` : blank('Nenhum orçamento cadastrado','Use Novo orçamento para preparar uma cotação.')}</section>`;
}

function proofLink(order) {
  if (order.status === 'Cancelado' && !order.proof) return '';
  return `<a class="action" href="/pedidos?comprovante=${order.id}">${order.proof ? 'Ver comprovante' : 'Registrar recebimento'}</a>`;
}

function receipt(list, get, url, company, user) {
  const client = get('clientes', Number(url.searchParams.get('cliente')));
  const id = Number(url.searchParams.get('ficha'));
  const orders = id ? [get('pedidos',id)].filter(Boolean) : list('pedidos').filter(o => o.customerId === client?.id && o.status !== 'Cancelado');
  const customer = id ? get('clientes', orders[0]?.customerId ?? 0) : client;
  if (!orders.length) return blank('Nenhum pedido encontrado','Volte à lista e selecione um pedido.');
  if (id && ['a5','a4-duplo'].includes(url.searchParams.get('papel'))) return printOrderSheet(list,get,url,company);
  const sum = key => brl(orders.reduce((total,o) => total + (o[key] || 0),0));
  return `<section class="panel receipt"><div class="panel-head">${brand(company.logo)}<div><h2>${id ? 'Ficha de pedido' : 'Pedido consolidado'}</h2><p>${e(company.tradeName || 'Delícias da Li')}</p></div>
    <div class="links no-print print">${id ? orderMessages(orders[0],customer) + proofLink(orders[0]) + (user.role === 'admin' ? deleteLink(orders[0]) : '') : ''}
    ${id ? `<a class="button secondary" href="/pedidos?ficha=${id}&amp;papel=a5">Impressão A5</a>
    <a class="button secondary" href="/pedidos?ficha=${id}&amp;papel=a4-duplo">2 fichas em A4</a>` : ''}
    <button type="button" class="secondary" id="print">${id ? 'Imprimir ficha completa' : 'Imprimir / PDF'}</button></div></div><div class="receipt-body">
    ${company.legalName || company.cnpj ? `<p class="muted">${e(company.legalName)}${company.cnpj ? ' · CNPJ ' + e(company.cnpj) : ''}</p>` : ''}
    <h3>Cliente · ${e(customer?.name)} · +${e(customer?.phone)}</h3>
    ${orders.map(o => `<article class="receipt-order"><h3>Pedido #${o.id} · ${dateBR(o.date)} às ${e(o.start)}${o.end ? ' até ' + e(o.end) : ''}</h3>
      <p>${e(o.method)}${o.address ? ' · ' + e(o.address) : ''}</p>
      ${[['Kit personalizado',o.kitName],['Tema',o.theme],['Fatias',o.slices],['Cores',o.colors],['Dedicatória',o.dedication],['Recheios',fillingText(o)],['Observações',o.notes]].filter(([,value]) => value).map(([label,value]) => `<p><strong>${label}</strong> · ${e(value)}</p>`).join('')}
      <table><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>
      ${o.items.map(i => `<tr><td>${e(i.name)}</td><td>${i.quantity}</td><td>${brl(i.price)}</td><td>${brl(i.price*i.quantity)}</td></tr>`).join('')}</tbody></table>
      <p>Acréscimos ${brl(orderExtras(o))} · Taxa ${brl(o.fee)} · Desconto ${brl(o.discount)} · <strong>Total ${brl(o.total)}</strong></p>
      ${o.expectedPayment ? `<p><strong>Forma combinada:</strong> ${e(o.expectedPayment)}</p>` : ''}
      ${orderPayments(o).length ? `<h4>Pagamentos registrados</h4><ul class="receipt-payments">${orderPayments(o).map(payment =>
        `<li>${dateBR(payment.date)} · ${e(payment.type)} · ${e(payment.method)} · <strong>${brl(payment.amount)}</strong></li>`).join('')}</ul>` : ''}
      <p>Recebido ${brl(received(o))} · <strong>Saldo ${brl(balance(o))}</strong></p></article>`).join('')}
    <h3>Resumo financeiro</h3><p>Itens ${sum('subtotal')} · Acréscimos ${brl(orders.reduce((total,o) => total+orderExtras(o),0))} · Entregas ${sum('fee')} · Descontos ${sum('discount')}</p>
    <p>Total ${sum('total')} · Recebido ${brl(orders.reduce((sum,o) => sum+received(o),0))} ·
    <strong>Restante ${brl(orders.reduce((sum,o) => sum+balance(o),0))}</strong></p>
    ${company.showPix && (company.pixQr || company.pixKey) ? `<div class="pix-info">
      ${company.pixQr ? `<img class="pix-qr" src="${e(company.pixQr)}" alt="QR Code para pagamento via Pix">` : ''}
      <div><h3>Pagamento via Pix</h3>${company.pixKey ? `<p><strong>Chave:</strong> ${e(company.pixKey)}</p>` : ''}
      ${company.pixHolder ? `<p>Titular: ${e(company.pixHolder)}</p>` : ''}</div></div>` : ''}</div></section>`;
}
function orders(list, url, user) {
  const all = list('pedidos');
  const open = all.filter(o => !['Concluído','Cancelado'].includes(o.status));
  const closed = url.searchParams.get('historico') === '1';
  const params = url.searchParams;
  const filtered = ['busca','status','modalidade','de','ate'].some(key => params.get(key));
  const month = businessDate().slice(0, 7);
  const historyDate = order => order.status === 'Concluído' ? completionDate(order) : order.date;
  const completed = all.filter(order => order.status === 'Concluído' && completionDate(order).startsWith(month + '-')).length;
  const historicalSearch = searchKey(params.get('busca')) || params.get('de') || params.get('ate');
  const historyUrl = '/pedidos?historico=1';
  const customers = new Map(list('clientes').map(customer => [customer.id, customer]));
  const shown = all.filter(order => closed === ['Concluído','Cancelado'].includes(order.status)
    && (!closed || historicalSearch || historyDate(order).startsWith(month + '-'))
    && matchesOrder(order, customers.get(order.customerId), params)
    && within(closed ? historyDate(order) : order.date, params.get('de'), params.get('ate')))
    .sort((a,b) => closed ? historyDate(b).localeCompare(historyDate(a)) : (a.date + a.start).localeCompare(b.date + b.start));
  const metrics = [
    ['▤','Em andamento',open.length,'pink'],
    ['◷','Em produção',open.filter(o => o.status === 'Em produção').length,'peach'],
    ['↗','Saiu para entrega',open.filter(o => o.status === 'Saiu para entrega').length,'mint'],
    ['✓','Concluídos no mês',completed,'mint',historyUrl + '&status=' + encodeURIComponent('Concluído')],
    ['R$','Total em aberto',brl(open.reduce((sum,o) => sum+balance(o),0)),'soft']
  ];
  return `<div class="metrics order-metrics">${metrics.map(([icon,label,value,color,href]) => {
    const content = `<span class="metric-icon ${color}" aria-hidden="true">${icon}</span><span>${label}</span><strong>${value}</strong>`;
    return href ? `<a class="metric metric-link" href="${e(href)}">${content}<small>Ver pedidos</small></a>` : `<article class="metric">${content}</article>`;
  }).join('')}</div>
    <section class="panel"><div class="panel-head"><div><h2>Fila de pedidos</h2><p class="muted">${closed ? 'O histórico abre no mês atual. Para consultar meses anteriores, pesquise por cliente, pedido ou produto, ou selecione um período.' : 'Acompanhe a produção e as entregas.'}</p></div>
    </div>
    <div class="tabs"><a class="${closed ? '' : 'selected'}" href="/pedidos">Em andamento <span>${open.length}</span></a><a class="${closed ? 'selected' : ''}" href="/pedidos?historico=1">Histórico</a></div>
    ${orderFilters(params, 'pedidos')}
    ${shown.length ? `${orderPrintControls(params)}<div class="table-scroll"><table><thead><tr>${orderPrintHead}<th>Pedido</th><th>Cliente</th><th>Data e horário</th><th>Status</th><th>Total</th><th>Ações</th></tr></thead><tbody>
    ${shown.map(o => { const c = customers.get(o.customerId); return `<tr>${orderPrintCell(o.id)}<td><strong>#${o.id}</strong><div class="muted">${e(o.items.map(i => i.name).join(', '))}</div></td>
    <td><strong>${e(c?.name)}</strong><div class="links">${c ? whatsapp(c.phone) : ''} ${o.address ? maps(o.address) : ''}</div></td>
    <td>${dateBR(o.date)} · ${e(o.start)}${o.end ? '–' + e(o.end) : ''}<div class="muted">${e(o.method)}</div></td>
    <td>${badge(o.status)}${o.status === 'Concluído' ? `<small>${o.completedDate ? 'Em ' + dateBR(o.completedDate) : 'Ref. ' + dateBR(o.date)}</small>` : ''}</td><td><strong>${brl(o.total)}</strong><small>Saldo ${brl(balance(o))}</small></td><td><div class="links order-actions">${editLink('pedidos', o.id)}
    <a class="action" href="/pedidos?ficha=${o.id}"><span aria-hidden="true">▤</span> Ficha</a>
    <a class="action" href="/pedidos?cliente=${o.customerId}"><span aria-hidden="true">▥</span> Consolidado</a>
    ${orderMessages(o,c)}${proofLink(o)}${user.role === 'admin' ? deleteLink(o) : ''}
    ${can(user,'finance') && hasFullCost(o) ? `<small>Margem estimada ${brl(o.total - orderCost(o))}</small>` : ''}</div></td></tr>`; }).join('')}</tbody></table></div>`
    : blank(filtered ? 'Nenhum resultado encontrado' : closed ? 'Histórico vazio' : 'Nenhum pedido em andamento', filtered ? 'Ajuste os filtros ou tente outro termo.' : closed ? 'Nenhum pedido encerrado neste mês. Use os filtros para buscar outros períodos.' : 'Use o botão Novo pedido para registrar uma encomenda.')}</section>`;
}

function imagePicker(name, image, label, cssClass, empty) {
  return `<div class="image-picker wide" data-image-picker data-image-class="${cssClass}" data-image-label="${label}" data-image-empty="${empty}">
    <div class="image-preview" data-image-preview>${image ? `<img class="${cssClass}" src="${e(image)}" alt="${label}">` : `<p class="muted">${empty}</p>`}</div>
    <label>${label} (PNG, JPG ou WebP, até 500 KB)<input type="file" accept="image/png,image/jpeg,image/webp"></label>
    <input type="hidden" name="${name}" value="${e(image)}">
    <button type="button" class="secondary" data-image-remove>Remover imagem</button>
  </div>`;
}

function settings(company, body) {
  const fields = ['tradeName','legalName','cnpj','pixKey','pixHolder'];
  const values = body ? Object.fromEntries(fields.map(key => [key, body.get(key)])) : company;
  return editor('configuracoes','Dados da empresa',null,
    input('Nome fantasia','tradeName',values.tradeName,'maxlength="120"') +
    input('Razão social','legalName',values.legalName,'maxlength="160"') +
    input('CNPJ','cnpj',values.cnpj,'placeholder="00.000.000/0000-00" maxlength="24"') +
    input('Compras por benefício de fidelidade','loyaltyThreshold',body?.get('loyaltyThreshold') || company.loyaltyThreshold || 5,'type="number" min="1" max="99" required') +
    `<fieldset class="wide form-section"><legend>Pix nas fichas</legend>
      ${imagePicker('pixQr', company.pixQr, 'QR Code Pix', 'pix-qr', 'Nenhum QR Code cadastrado.')}
      ${input('Chave Pix (opcional)','pixKey',values.pixKey,'maxlength="150" autocomplete="off"')}
      ${input('Titular da chave','pixHolder',values.pixHolder,'maxlength="120"')}
      ${checkbox('Exibir o Pix na ficha individual e no consolidado', 'showPix', body ? body.has('showPix') : company.showPix)}</fieldset>
      <fieldset class="wide form-section"><legend>Logo do sistema</legend>
      ${imagePicker('logo', company.logo, 'Logo', 'brand-logo', 'Nenhuma logo cadastrada.')}</fieldset>`, '/');
}

export function render({page,user,first,url,error,body,list,get,company,alerts,setupRequired,setupBlocked}) {
  const logo = company.logo;
  const deletedMessage = { catalogo:'Item excluído do catálogo.', pedidos:'Pedido excluído.', compras:'Compra excluída.' }[page];
  const notice = error ? `<p class="notice error" role="alert">${e(error)}</p>`
    : deletedMessage && url.searchParams.has('excluido') ? `<p class="notice" role="status">${deletedMessage}</p>`
    : url.searchParams.has('salvo') ? '<p class="notice" role="status">Alterações salvas.</p>' : '';
  const loginPage = page === 'login';
  let content;
  if (loginPage) {
    content = `<main class="login"><section class="panel login-card" aria-labelledby="login-title">
      <div class="login-brand">${brand(logo)}<div><strong>${e(company.tradeName || 'Delícias da Li')}</strong><small>Gestão de pedidos</small></div></div>
      <h1 id="login-title">${first ? 'Crie sua conta administradora' : 'Acesse sua conta'}</h1>
      ${notice}${url.searchParams.has('backup') ? '<p class="notice" role="status">Backup restaurado. Entre com uma conta que estava no backup.</p>' : ''}
      ${url.searchParams.has('created') ? '<p class="notice" role="status">Conta criada. Entre com seu e-mail e senha.</p>' : ''}
      ${first && setupBlocked ? '<p class="notice" role="status">A ativação inicial precisa de um código configurado no servidor.</p>' : `
      <form method="post" action="/login" class="form">
        ${first ? input('Seu nome','name',body?.get('name'),'required maxlength="120" autocomplete="name"') : ''}
        ${first && setupRequired ? input('Código de ativação','setupCode','','type="password" required maxlength="300" autocomplete="off"') : ''}
        ${input('E-mail','email',body?.get('email'),'required type="email" maxlength="150" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false"')}
        <div class="login-password"><label for="login-password">Senha</label><div class="login-password-control">
          <input id="login-password" name="password" type="password" required ${first ? 'minlength="8"' : ''} maxlength="128"
            autocomplete="${first ? 'new-password' : 'current-password'}">
          <button class="secondary" type="button" id="toggle-password" aria-controls="login-password" aria-pressed="false" hidden>Mostrar</button>
        </div></div>
        ${first ? '<small>Use pelo menos 8 caracteres.</small>' : ''}
        <button type="submit">${first ? 'Criar conta' : 'Entrar'}</button>
      </form>`}
      ${first ? '' : '<details class="login-help"><summary>Esqueceu sua senha?</summary><p>Um administrador pode definir uma nova senha em Usuários.</p></details>'}
    </section></main>`;
  } else {
    const editId = Number(url.searchParams.get('editar') || body?.get('id'));
    const edit = ['clientes','pedidos','catalogo','usuarios','orcamentos','ingredientes'].includes(page) && !body?.has('action')
      && (url.searchParams.has('novo') || Boolean(editId) || Boolean(error && body));
    const record = (editId && get(page,editId)) || {};
    if (error && body && edit) {
      const orderFields = ['customerId','status','method','address','date','start','end','theme','slices','colors','dedication','filling','notes','expectedPayment','approval','kitName','lossReason','lossNote'];
      const editableFields = {
        clientes: ['name','phone','notes'],
        ingredientes: ['name','stock','unit'],
        catalogo: ['name','category','description'],
        usuarios: ['name','email','role'],
        pedidos: orderFields, orcamentos: orderFields
      };
      for (const key of editableFields[page]) record[key] = body.get(key) || '';
      if (page === 'clientes') {
        record.addresses = (body.get('addresses') || '').split('\n');
        record.loyalty = body.has('loyalty');
      }
      if (['catalogo','usuarios'].includes(page)) record.active = body.has('active');
      for (const key of ['price','fee','extra','discount']) {
        if (page === 'catalogo' && key === 'price' || ['pedidos','orcamentos'].includes(page) && key !== 'price') {
          record[key] = Math.round(Number((body.get(key) || '').replace(',','.')) * 100);
        }
      }
      if (page === 'ingredientes' && record.id) record.unit = get(page,record.id).unit;
      if (page === 'catalogo') {
        if (body.has('recipeForm')) {
          const amounts = body.getAll('recipeAmount');
          record.recipe = { yield:body.get('recipeYield'), ingredients:body.getAll('recipeIngredient').slice(0,60)
            .map((id,index) => ({ id, amount:amounts[index] })) };
        }
        record.costs = Object.fromEntries(Object.keys(costFields).map(key => [key,Math.round(Number((body.get(key) || '').replace(',','.')) * 100)]));
      }
      if (page === 'usuarios' && body.has('permissionsForm')) {
        record.permissions = Object.fromEntries(Object.keys(permissionFields).map(key => [key,body.has(key)]));
      }
      if (['pedidos','orcamentos'].includes(page)) {
        if (body.has('fillingsForm')) {
          const amounts = body.getAll('fillingAmount');
          record.fillings = body.getAll('fillingName').slice(0,30).map((name,index) => ({name,rawAmount:amounts[index]}));
        }
        if (body.has('deliveryCost')) record.deliveryCost = body.get('deliveryCost') ? Math.round(Number(body.get('deliveryCost').replace(',','.')) * 100) : null;
        const methods = body.getAll('paymentMethod');
        const types = body.getAll('paymentType');
        const amounts = body.getAll('paymentAmount');
        record.replaceDeposit = body.has('replaceDeposit');
        record.payments = body.getAll('paymentDate').slice(0,50).map((date,index) => ({
          date, method: methods[index], type: types[index], rawAmount: amounts[index], amount: 0
        }));
        const saved = record.items || [];
        record.items = body.getAll('product').slice(0,50).map((product,index) => {
          const existing = saved.find(item => item.productId === Number(product));
          const current = get('catalogo',Number(product));
          return { productId: Number(product), name: existing?.name ?? current?.name,
            price: existing?.price ?? current?.price, quantity: body.getAll('quantity')[index] };
        });
      }
    }
    const deletingProduct = page === 'catalogo' && url.searchParams.has('excluir');
    const deletingOrder = page === 'pedidos' && url.searchParams.has('excluir');
    const orderToDelete = deletingOrder ? get('pedidos',Number(url.searchParams.get('excluir'))) : null;
    const proofId = page === 'pedidos' ? Number(url.searchParams.get('comprovante')) : 0;
    const proofOrder = proofId ? get('pedidos',proofId) : null;
    const utilityTitle = { ingredientes:'Estoque de insumos', cardapio:'Cardápio compartilhável' };
    const customerOrders = page === 'clientes' && url.searchParams.has('pedidos');
    const batchPrint = page === 'pedidos' && url.searchParams.get('papel') === 'a4-lote';
    const report = page === 'pedidos' && (url.searchParams.has('ficha') || url.searchParams.has('cliente'));
    const sections = Object.keys(labels).filter(key => (user.role === 'admin' || !['usuarios','configuracoes'].includes(key))
      && (can(user,'finance') || !['dashboard','relatorios'].includes(key)));
    const descriptions = {compras:'Registre insumos comprados, guarde notas e planeje a próxima compra.',agenda:'Acompanhe os pedidos de cada dia, a produção da semana e os atrasos.',orcamentos:'Prepare cotações e converta as aprovadas em pedidos.',dashboard:'Veja como as vendas e os recebimentos evoluem ao longo do mês.',relatorios:'Filtre pedidos, vendas e pagamentos para imprimir ou exportar.',pedidos:'Gerencie suas encomendas, retiradas e entregas.',clientes:'Mantenha os contatos e endereços à mão.',catalogo:'Gerencie os itens e os preços do cardápio.',usuarios:'Controle quem pode acessar o sistema.',configuracoes:'Gerencie os dados da empresa, a logo e a chave Pix.'};
    const actions = {ingredientes:can(user,'prices') ? 'Novo insumo' : '',pedidos:'Novo pedido',orcamentos:'Novo orçamento',clientes:'Novo cliente',catalogo:can(user,'prices') ? 'Novo produto' : '',usuarios:'Novo usuário'};
    let section;
    if (deletingProduct) section = confirmCatalogDeletion(get('catalogo',Number(url.searchParams.get('excluir'))));
    else if (deletingOrder) section = confirmOrderDeletion(orderToDelete, orderToDelete && get('clientes',orderToDelete.customerId));
    else if (proofId) section = proofPage(proofOrder,proofOrder && get('clientes',proofOrder.customerId),company,url.searchParams.has('alterar') || Boolean(error),error ? body : null);
    else if (customerOrders) section = customerHistory(list,get,url);
    else if (batchPrint) section = printOrderBatch(get,url,company);
    else if (report) section = receipt(list,get,url,company,user);
    else if (page === 'dashboard') section = dashboard(list,url);
    else if (page === 'relatorios') {
      const type = url.searchParams.get('tipo');
      section = type === 'compras' ? purchasesReport(list,url) : type === 'orcamentos' ? lostQuotes(list,url) : reports(list,url,company);
    }
    else if (page === 'compras') {
      if (!can(user,'finance') || url.searchParams.get('aba') === 'planejamento') section = shoppingPage(list,url,can(user,'finance'));
      else if (url.searchParams.has('excluir')) section = confirmPurchaseDeletion(get('compras',Number(url.searchParams.get('excluir'))));
      else if (url.searchParams.has('notas')) section = purchaseNotes(list,get('compras',Number(url.searchParams.get('notas'))));
      else if (url.searchParams.has('novo') || url.searchParams.has('editar')) {
        const purchase = url.searchParams.has('editar') ? get('compras',Number(url.searchParams.get('editar'))) : null;
        section = !purchase && url.searchParams.has('editar') ? blank('Compra não encontrada','Volte à lista de compras.')
          : purchaseEditor(list,purchase,error ? body : null,user.role === 'admin');
      } else section = purchasesPage(list,url,user.role === 'admin');
    }
    else if (page === 'cardapio') section = sharedMenu(list,company);
    else if (page === 'ingredientes') section = edit ? editor(page,record.id ? 'Editar insumo' : 'Novo insumo',record.id,ingredientFields(record)) : ingredientList(list,can(user,'prices'));
    else if (page === 'agenda') section = agenda(list,url);
    else if (page === 'pedidos' && editId && !record.id) section = blank('Pedido não encontrado','O pedido pode já ter sido excluído.');
    else if (page === 'pedidos') section = edit ? orderEditor(list,get,record,page,user) : orders(list,url,user);
    else if (page === 'orcamentos') section = edit ? orderEditor(list,get,record,page,user,url.searchParams.has('kit')) : quotes(list,get,user);
    else if (page === 'clientes') section = customers(list,edit,record,company,url,error ? body : null);
    else if (page === 'catalogo' && editId && !record.id) section = blank('Item não encontrado','O kit ou produto pode já ter sido excluído.');
    else if (page === 'catalogo') section = products(list,edit,record,url,user);
    else if (page === 'usuarios') section = users(list,get,edit,record,user);
    else if (page === 'configuracoes') section = settings(company, error ? body : null) + backupPanel();
    content = `<div class="layout"><aside class="sidebar"><div class="sidebar-head"><a href="/" class="brand">${brand(logo)}<span><strong>${e(company.tradeName || 'Delícias da Li')}</strong><small>Doces e salgados</small></span></a>
      <button type="button" id="mobile-menu-toggle" class="action mobile-menu-toggle" aria-expanded="false" aria-controls="main-navigation" hidden>Menu</button></div>
      <nav id="main-navigation" aria-label="Menu principal">${sections.map(key => `<a href="/${key}" ${page === key ? 'aria-current="page"' : ''}><span aria-hidden="true">${icons[key]}</span>${labels[key]}${key === 'agenda' ? `<strong id="agenda-count" class="agenda-count" ${alerts.scheduled ? '' : 'hidden'} aria-label="Pedidos de hoje">${alerts.scheduled}</strong>` : ''}</a>`).join('')}</nav>
      <button class="secondary theme-toggle" type="button" id="theme-toggle" aria-pressed="false"><span aria-hidden="true">☾</span> <span id="theme-label">Modo escuro</span></button>
      <div class="account"><span class="avatar">${e(user.name.slice(0,1).toUpperCase())}</span><div><strong>${e(user.name)}</strong><small>${user.role === 'admin' ? 'Administrador' : 'Operador'}</small></div>
      <form method="post" action="/sair"><button class="logout" title="Sair" aria-label="Sair">↗</button></form></div></aside>
      <main class="workspace"><header class="page-head"><div><h1>${labels[page] || utilityTitle[page] || 'Delícias da Li'}</h1><p>${descriptions[page] || ''}</p></div>
      ${!edit && !report && !batchPrint && !customerOrders && !proofId && !deletingOrder && !deletingProduct && actions[page] ? `<a class="button" href="/${page}?novo=1">+ ${actions[page]}</a>` : ''}
      ${report || proofId || deletingOrder ? '<a class="button secondary" href="/pedidos">Voltar aos pedidos</a>' : ''}</header>${notice}${section || ''}</main></div>`;
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${labels[page] ? labels[page] + ' · ' : ''}Delícias da Li</title><script src="/theme.js"></script><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head><body>${content}</body></html>`;
}
