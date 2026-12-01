import { purchaseData, purchasesByIngredient } from './purchase-tools.js';
import { dateBR, blank, brl, e, input, option, select } from './ui.js';
import { businessDate } from './finance.js';
import { shoppingWeek } from './sales-tools.js';

const quantity = value => new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3}).format(value);
const pieColors = ['#b5477d','#2e8678','#c77732','#7259a9','#3579b1','#9b5645'];
const noteLink = id => '/compras?notas=' + id;

const deletePurchaseLink = id => `<a class="action danger" href="/compras?excluir=${id}">Excluir compra</a>`;

export function confirmPurchaseDeletion(purchase) {
  if (!purchase) return blank('Compra não encontrada','A compra pode já ter sido excluída.');
  return `<section class="panel editor"><h2>Excluir compra #${purchase.id}?</h2>
    <p>${dateBR(purchase.date)} · ${e(purchase.supplier)} · <strong>${brl(purchase.total)}</strong></p>
    <p>A compra sairá da lista, dos totais e dos relatórios. As notas vinculadas serão mantidas no backup.</p>
    <form class="links" method="post" action="/compras?excluir=${purchase.id}">
      <input type="hidden" name="id" value="${purchase.id}">
      <a class="button secondary" href="/compras?dia=${e(purchase.date)}">Voltar à semana</a>
      <button class="action danger" name="action" value="excluir">Confirmar exclusão</button>
    </form></section>`;
}

function purchaseTable(data, {report = false, canDelete = false} = {}) {
  return data.purchases.length ? `<div class="table-scroll"><table><thead><tr>
    <th>Data</th><th>Compra e fornecedor</th><th>Insumos</th><th>Valor gasto</th>${report ? '<th>Notas</th>' : ''}<th class="no-print">Ações</th></tr></thead><tbody>
    ${data.purchases.map(purchase => `<tr><td class="report-date">${dateBR(purchase.date)}</td>
      <td><strong>#${purchase.id}</strong> · ${e(purchase.supplier)}</td>
      <td>${purchase.items.map(item => `${quantity(item.quantity)} ${e(item.unit)} · ${e(item.name)} · ${brl(item.amount)}`).join('<br>')}</td>
      <td class="report-money"><strong>${brl(purchase.total)}</strong></td>
      ${report ? `<td>${data.notes.get(purchase.id) || 0}</td>` : ''}
      <td class="no-print"><div class="links"><a class="action" href="${noteLink(purchase.id)}">${report ? 'Ver notas' : 'Anexar / ver notas'} (${data.notes.get(purchase.id) || 0})</a>
        ${report ? '' : `<a class="action" href="/compras?editar=${purchase.id}">Editar</a>`}${canDelete ? deletePurchaseLink(purchase.id) : ''}</div></td></tr>`).join('')}
  </tbody></table></div>` : blank('Nenhuma compra encontrada','Registre uma compra ou ajuste o período consultado.');
}

export function purchasesPage(list, url, canDelete) {
  const { date, from, to } = shoppingWeek(url.searchParams.get('dia'));
  const params = new URLSearchParams({de:from,ate:to});
  const data = purchaseData(list,params);
  return `<section class="panel"><div class="panel-head"><div><h2>Compras da semana</h2><p>${dateBR(from)} a ${dateBR(to)} · Total gasto <strong>${brl(data.total)}</strong></p></div>
    <div class="links"><a class="button" href="/compras?novo=1">+ Registrar compra</a>
      <a class="action" href="/ingredientes">Estoque de insumos</a><a class="action" href="/compras?aba=planejamento&amp;dia=${date}">Planejar lista de compras</a>
      <a class="action" href="/relatorios?tipo=compras&amp;${e(params)}">Relatório de gastos</a></div></div>
    <form class="filters" method="get" action="/compras">${input('Selecione um dia da semana','dia',date,'type="date" required')}
      <div class="filter-actions"><button>Consultar semana</button><a class="button secondary" href="/compras">Semana atual</a></div></form>
    ${purchaseTable(data,{canDelete})}</section>`;
}

export function purchaseEditor(list, purchase, body, canDelete) {
  const ingredients = list('ingredientes');
  if (!ingredients.length) return `<section class="panel editor"><h2>Cadastrar insumos</h2>
    <p>Cadastre os insumos e suas unidades antes de registrar a compra.</p><a class="button" href="/ingredientes?novo=1">Novo insumo</a></section>`;
  const row = (item = {}) => `<div class="purchase-row">
    ${select('Insumo','ingredient',option('','Selecione',item.ingredientId) + ingredients.map(ingredient =>
      option(ingredient.id,`${ingredient.name} (${ingredient.unit})`,item.ingredientId)).join(''))}
    ${input('Quantidade','quantity',item.quantity ?? '', 'inputmode="decimal" required')}
    ${input('Valor pago pelo item (R$)','amount',item.rawAmount ?? (item.amount == null ? '' : (item.amount/100).toFixed(2)), 'inputmode="decimal" required')}
    <button type="button" class="action danger" data-remove-purchase aria-label="Remover insumo">×</button></div>`;
  const rows = body?.has('ingredient') ? body.getAll('ingredient').slice(0,60).map((id,index) => ({
    ingredientId:id, quantity:body.getAll('quantity')[index], rawAmount:body.getAll('amount')[index]
  })) : purchase?.items || [{}];
  return `<section class="panel editor"><h2>${purchase ? 'Editar compra #' + purchase.id : 'Registrar compra'}</h2>
    <form class="form" method="post" action="/compras${purchase ? '?editar=' + purchase.id : '?novo=1'}">
      <input type="hidden" name="id" value="${purchase?.id || ''}">
      ${input('Data da compra','date',body?.get('date') ?? purchase?.date ?? businessDate(),`type="date" max="${businessDate()}" required`)}
      ${input('Mercado ou fornecedor','supplier',body?.get('supplier') ?? purchase?.supplier,'maxlength="120" required')}
      <fieldset class="wide"><legend>Itens da compra</legend>
        <p class="muted">Informe a quantidade comprada e o valor total pago por cada insumo, já com os descontos aplicados.</p>
        <div id="purchase-items">${rows.map(row).join('')}</div><template id="purchase-template">${row()}</template>
        <button type="button" id="add-purchase" class="secondary">+ Adicionar insumo</button></fieldset>
      ${input('Observação','note',body?.get('note') ?? purchase?.note,'maxlength="500"')}
      <p><strong>Total:</strong> <output id="purchase-total"></output></p>
      <div class="form-actions wide"><a class="button secondary" href="/compras">Voltar</a><button type="submit">Salvar compra</button></div>
    </form>${purchase && canDelete ? `<div class="access-panel">${deletePurchaseLink(purchase.id)}</div>` : ''}</section>`;
}

export function purchaseNotes(list, purchase) {
  if (!purchase) return blank('Compra não encontrada','Abra os anexos pela lista de compras registradas.');
  const notes = list('notas_compra').filter(note => note.purchaseId === purchase.id);
  return `<section class="panel editor"><div class="card-head"><div><h2>Notas da compra #${purchase.id}</h2>
    <p>${dateBR(purchase.date)} · ${e(purchase.supplier)} · ${brl(purchase.total)}</p>
    ${purchase.note ? `<p>${e(purchase.note)}</p>` : ''}</div><a class="action" href="/compras?dia=${e(purchase.date)}">Voltar à semana</a></div>
    ${notes.length ? `<ul class="rank-list">${notes.map(note => `<li><span>${e(note.name)}</span>
      <a class="action" href="/nota-compra?id=${note.id}" target="_blank" rel="noopener">Visualizar nota</a></li>`).join('')}</ul>` :
      '<p>Nenhuma nota anexada.</p>'}
    <form id="purchase-note-form" class="form" method="post" action="${noteLink(purchase.id)}">
      <input type="hidden" name="id" value="${purchase.id}"><input type="hidden" name="action" value="anexar">
      <input type="hidden" name="fileName"><input type="hidden" name="fileType"><input type="hidden" name="fileData">
      <label class="wide">Anexar nota (PDF, PNG, JPG ou WebP, até 2 MB)<input id="purchase-note-file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" required></label>
      <div class="form-actions wide"><button type="submit">Anexar nota</button></div></form></section>`;
}

export function purchasesReport(list, url) {
  const params = url.searchParams;
  const data = purchaseData(list,params);
  const csv = new URLSearchParams(params);
  csv.set('formato','csv');
  return `<section class="panel report-controls no-print"><div class="panel-head"><h2>Gastos com insumos</h2><a class="action" href="/relatorios">Relatórios de vendas</a></div>
    <form class="filters" method="get" action="/relatorios#resultado"><input type="hidden" name="tipo" value="compras">
      ${input('Comprado desde','de',params.get('de'),'type="date"')}${input('Comprado até','ate',params.get('ate'),'type="date"')}
      ${input('Mercado ou fornecedor','fornecedor',params.get('fornecedor'),'type="search"')}
      <div class="filter-actions"><button>Gerar relatório</button><a class="button secondary" href="/relatorios?tipo=compras">Limpar</a></div></form></section>
    <section class="panel report-result" id="resultado"><div class="panel-head"><div><h2>Compras registradas</h2>
      <p>${data.purchases.length} compra(s) · <strong>Total gasto ${brl(data.total)}</strong></p></div>
      ${data.purchases.length ? `<div class="links no-print"><a class="button secondary" href="/relatorios?${e(csv)}">Baixar CSV</a><button type="button" class="secondary" id="print">Imprimir / PDF</button></div>` : ''}</div>
      ${data.error ? `<p class="notice error report-message" role="alert">${e(data.error)}</p>` : purchaseTable(data,{report:true})}</section>`;
}

export function purchasePie(list, month, dateParams) {
  const slices = purchasesByIngredient(list,month);
  const total = slices.reduce((sum,item) => sum + item.amount,0);
  const percent = new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
  return `<section class="panel insight"><div class="panel-head"><div><h2>Gastos por insumo</h2><p>Compras registradas no mês</p></div>
    <a class="action" href="/relatorios?tipo=compras&amp;${e(dateParams)}">Ver gastos</a></div>
    ${total ? `<div class="purchase-pie"><canvas id="purchase-pie-chart" width="180" height="180" aria-label="Gráfico de pizza dos gastos por insumo" role="img"></canvas>
      <div><p>Total gasto <strong>${brl(total)}</strong></p><ul class="purchase-pie-legend">
      ${slices.map((item,index) => `<li data-amount="${item.amount}" data-color="${pieColors[index]}">
        <span>${e(item.name)}</span><strong>${brl(item.amount)}</strong><small>${percent.format(item.amount/total)}</small></li>`).join('')}
      </ul></div></div>` : '<p class="insight-empty">Sem gastos com insumos no mês selecionado.</p>'}</section>`;
}
