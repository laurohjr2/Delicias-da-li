import { businessDate, csvCell, saleDate } from './finance.js';
import { lossReasons, quoteReport, shoppingData, units } from './sales-tools.js';
import { badge, blank, brand, brl, dateBR, e, editLink, input, option, options, select } from './ui.js';

const quantity = value => new Intl.NumberFormat('pt-BR', { maximumFractionDigits:3 }).format(value);

export function shoppingPage(list, url, canSeePurchases) {
  const data = shoppingData(list,url.searchParams.get('dia'));
  return `<section class="panel receipt"><div class="panel-head"><div><h2>Planejamento · Semana de ${dateBR(data.from)} a ${dateBR(data.to)}</h2>
    <p>${data.orders.length} pedido(s) confirmado(s) ou em produção, pronto(s) ou em entrega.</p></div>
    <div class="links no-print print">${canSeePurchases ? '<a class="action" href="/compras">Compras registradas</a>' : ''}
    <a class="button secondary" href="/ingredientes">Estoque de insumos</a><button type="button" class="secondary" id="print">Imprimir / PDF</button></div></div>
    <form class="filters no-print" method="get" action="/compras"><input type="hidden" name="aba" value="planejamento">${input('Selecione um dia da semana','dia',data.date,'type="date" required')}
    <div class="filter-actions"><button>Consultar semana</button><a class="button secondary" href="/compras?aba=planejamento">Semana atual</a></div></form>
    <p class="report-note muted">A comprar = necessidade das receitas menos o estoque informado. Atualize o estoque após comprar ou consumir ingredientes.</p>
    ${data.missing.size ? `<div class="notice report-message"><strong>Itens sem receita cadastrada</strong>
      <ul>${[...data.missing].map(([name,amount]) => `<li>${amount} × ${e(name)}</li>`).join('')}</ul></div>` : ''}
    ${data.rows.length ? `<div class="table-scroll"><table><thead><tr><th>Ingrediente</th><th>Necessário</th><th>Estoque informado</th><th>A comprar</th></tr></thead><tbody>
      ${data.rows.map(row => `<tr><td>${e(row.name)}</td><td>${quantity(row.needed)} ${e(row.unit)}</td>
        <td>${quantity(row.stock)} ${e(row.unit)}</td><td><strong>${quantity(row.buy)} ${e(row.unit)}</strong></td></tr>`).join('')}
      </tbody></table></div>` : blank('Sem ingredientes calculados','Cadastre as receitas em Kits e produtos e confira os pedidos da semana.')}</section>`;
}

export function ingredientList(list, canEdit) {
  const entries = list('ingredientes');
  return `<section class="panel"><div class="panel-head"><h2>Estoque de insumos</h2><a class="action" href="/compras">Insumos e compras</a></div>
    ${entries.length ? `<div class="table-scroll"><table><thead><tr><th>Ingrediente</th><th>Estoque</th><th>Ações</th></tr></thead><tbody>
    ${entries.map(item => `<tr><td>${e(item.name)}</td><td>${quantity(item.stock)} ${e(item.unit)}</td><td>${canEdit ? editLink('ingredientes',item.id) : '—'}</td></tr>`).join('')}</tbody></table></div>` :
    blank('Nenhum ingrediente cadastrado','Cadastre os ingredientes antes de montar suas receitas.')}</section>`;
}

export function ingredientFields(record) {
  return input('Ingrediente','name',record.name,'required maxlength="120"') +
    (record.id ? `<div><strong>Unidade:</strong> ${e(record.unit)}<small>A unidade é usada nas receitas já vinculadas.</small></div>` :
      select('Unidade usada nas receitas','unit',units.map(unit => option(unit,unit,record.unit)).join(''))) +
    input('Estoque disponível','stock',record.stock ?? 0,'inputmode="decimal" required');
}

export function recipeFields(ingredients, recipe) {
  if (!ingredients.length) return '<fieldset class="wide"><legend>Receita</legend><p>Cadastre os ingredientes para calcular a lista de compras.</p><a class="action" href="/ingredientes?novo=1">Cadastrar ingrediente</a></fieldset>';
  const row = (value = {}) => `<div class="item-row">
    ${select('Ingrediente','recipeIngredient',option('', 'Selecione', value.id) + ingredients.map(item =>
      option(item.id,`${item.name} (${item.unit})`,value.id)).join(''))}
    ${input('Qtd.','recipeAmount',value.amount ?? '','inputmode="decimal"')}
    <button type="button" class="action danger" data-remove-recipe aria-label="Remover ingrediente">×</button></div>`;
  return `<fieldset class="wide recipe-editor"><legend>Receita para a lista de compras</legend>
    <p class="muted">Informe quantas unidades de venda o lote rende e a quantidade total de cada ingrediente no lote.</p>
    <input type="hidden" name="recipeForm" value="1">
    ${input('Rendimento do lote em unidades de venda','recipeYield',recipe?.yield || 1,'type="number" min="1" max="99999"')}
    <div id="recipe-items">${(recipe?.ingredients || []).map(row).join('')}</div><template id="recipe-template">${row()}</template>
    <button type="button" class="secondary" id="add-recipe">+ Adicionar ingrediente</button></fieldset>`;
}

export function proofPage(order, client, company, editing, body) {
  if (!order) return blank('Pedido não encontrado','Volte à lista de pedidos e selecione o comprovante.');
  const proof = order.proof;
  const title = 'Comprovante de ' + ((proof?.method || order.method) === 'Entrega' ? 'entrega' : 'retirada');
  if (editing || !proof) {
    if (order.status === 'Cancelado') return blank('Pedido cancelado','O recebimento só pode ser registrado para pedidos válidos.');
    const field = (key,value) => body?.get(key) ?? value;
    return `<section class="panel editor"><h2>${title} · #${order.id}</h2><p>${e(client?.name)} · ${e(order.method)} agendada para ${dateBR(order.date)} às ${e(order.start)}</p>
      <form class="form" method="post" action="/pedidos?comprovante=${order.id}">
      <input type="hidden" name="id" value="${order.id}"><input type="hidden" name="action" value="comprovante">
      ${input('Nome de quem recebeu','recipient',field('recipient',proof?.recipient || client?.name),'required maxlength="120"')}
      ${input('Data do recebimento','proofDate',field('proofDate',proof?.date || businessDate()),`type="date" max="${businessDate()}" required`)}
      ${input('Horário real','proofTime',field('proofTime',proof?.time),'type="time" required')}
      ${input('Observação','proofNote',field('proofNote',proof?.note),'maxlength="500"')}
      <div class="form-actions wide"><a class="button secondary" href="/pedidos?ficha=${order.id}">Voltar</a><button>Salvar comprovante</button></div>
      <small class="wide">Ao registrar o recebimento, o pedido é marcado como concluído.</small></form></section>`;
  }
  return `<section class="panel receipt"><div class="panel-head">${brand(company.logo)}<div><h2>${title}</h2><p>${e(company.tradeName || 'Delícias da Li')}</p></div>
    <div class="links no-print print">${order.status !== 'Cancelado' ? `<a class="action" href="/pedidos?comprovante=${order.id}&amp;alterar=1">Editar comprovante</a>` : ''}
    <button type="button" class="secondary" id="print">Imprimir / PDF</button></div></div>
    <div class="receipt-body"><h3>Pedido #${order.id} · ${e(client?.name)}</h3>
    <p><strong>Recebido por:</strong> ${e(proof.recipient)}</p><p><strong>Data e horário:</strong> ${dateBR(proof.date)} às ${e(proof.time)}</p>
    ${proof.address ? `<p><strong>Endereço:</strong> ${e(proof.address)}</p>` : ''}
    <p><strong>Itens:</strong> ${e((proof.items || order.items.map(item => item.quantity + ' × ' + item.name)).join(', '))}</p>
    ${proof.note ? `<p><strong>Observação:</strong> ${e(proof.note)}</p>` : ''}<small>Registro feito por ${e(proof.recordedBy)}.</small></div></section>`;
}

export function sharedMenu(list, company) {
  const categories = new Map();
  for (const item of list('catalogo').filter(item => item.active)) {
    if (!categories.has(item.category)) categories.set(item.category,[]);
    categories.get(item.category).push(item);
  }
  return `<section class="panel menu-sheet"><div class="panel-head">${brand(company.logo)}<div><h2>${e(company.tradeName || 'Delícias da Li')}</h2><p>Cardápio · Doces e salgados</p></div>
    <button type="button" class="secondary no-print" id="print">Imprimir / Salvar como PDF</button></div>
    ${categories.size ? [...categories].map(([category,items]) => `<section class="menu-category"><h3>${e(category)}</h3>
      <div class="menu-items">${items.map(item => `<article><div><h4>${e(item.name)}</h4>
        ${item.description ? `<p>${e(item.description)}</p>` : ''}</div><strong>${brl(item.price)}</strong>
        ${item.menuPhoto ? `<img src="${e(item.menuPhoto)}" alt="${e(item.name)}">` : ''}</article>`).join('')}</div></section>`).join('') :
    blank('Nenhum produto ativo','Ative os produtos que devem aparecer no cardápio.')}</section>`;
}

export function lostQuotes(list, url) {
  const params = url.searchParams;
  const result = quoteReport(list, params);
  const csv = new URLSearchParams(params);
  csv.set('formato','csv');
  return `<section class="panel report-controls no-print"><div class="panel-head"><h2>Orçamentos perdidos e conversão</h2><a class="action" href="/relatorios">Relatórios financeiros</a></div>
    <form class="filters" method="get" action="/relatorios"><input type="hidden" name="tipo" value="orcamentos">
    ${input('Criado desde','de',params.get('de'),'type="date"')}${input('Criado até','ate',params.get('ate'),'type="date"')}
    ${select('Status','status',options(['Rascunho','Enviado','Recusado','Convertido'],params.get('status')))}
    ${select('Motivo da perda','motivo',options([...lossReasons,'Não informado'],params.get('motivo')))}
    <div class="filter-actions"><button>Gerar relatório</button><a class="button secondary" href="/relatorios?tipo=orcamentos">Limpar</a></div></form></section>
    <section class="panel report-result"><div class="panel-head"><div><h2>Conversão de orçamentos</h2>
    <p>${result.won.length} convertido(s) · ${result.lost.length} perdido(s) · ${result.quotes.length - result.won.length - result.lost.length} em aberto</p>
    ${result.conversion != null ? `<p>Conversão entre os orçamentos decididos: <strong>${new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1}).format(result.conversion)}</strong></p>` : ''}</div>
    ${result.rows.length ? `<div class="links no-print"><a class="button secondary" href="/relatorios?${e(csv.toString())}">Baixar CSV</a><button type="button" class="secondary" id="print">Imprimir / PDF</button></div>` : ''}</div>
    ${result.error ? `<p class="notice error report-message" role="alert">${e(result.error)}</p>` : ''}
    ${result.reasons.size ? `<p class="report-note">Motivos no período · ${[...result.reasons].sort((a,b) => b[1]-a[1]).map(([name,count]) => e(name) + ' (' + count + ')').join(' · ')} · Valor perdido ${brl(result.lost.reduce((sum,quote) => sum + quote.total,0))}</p>` : ''}
    ${result.rows.length ? `<div class="table-scroll"><table><thead><tr><th>Criado</th><th>Orçamento</th><th>Cliente</th><th>Status</th><th>Motivo</th><th>Valor</th></tr></thead><tbody>
    ${result.rows.map(({quote,client}) => `<tr><td class="report-date">${dateBR(saleDate(quote))}</td><td>${quote.id}</td><td>${e(client?.name)}</td><td>${badge(quote.status)}</td>
      <td>${e(quote.status === 'Recusado' ? quote.lossReason || 'Não informado' : '—')}${quote.lossNote ? `<small>${e(quote.lossNote)}</small>` : ''}</td><td class="report-money">${brl(quote.total)}</td></tr>`).join('')}
    </tbody></table></div>` : blank('Nenhum orçamento encontrado','Confira o período e os filtros selecionados.')}</section>`;
}

export function lostQuotesCsv(data) {
  const rows = [['Criado','Orçamento','Cliente','Status','Motivo','Observação','Valor (R$)'],
    ...data.rows.map(({quote,client}) => [saleDate(quote),quote.id,client?.name,quote.status,
      quote.status === 'Recusado' ? quote.lossReason || 'Não informado' : '',quote.lossNote,(quote.total / 100).toFixed(2).replace('.',',')])];
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
