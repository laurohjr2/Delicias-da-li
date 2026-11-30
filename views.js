import { fillings } from './catalog.js';

export const statuses = ['Novo','Confirmado','Em produção','Pronto','Saiu para entrega','Concluído','Cancelado'];
const labels = { pedidos:'Pedidos', clientes:'Clientes', fidelidade:'Fidelidade', catalogo:'Kits e produtos', usuarios:'Usuários', marca:'Identidade visual' };
const icons = { pedidos:'▤', clientes:'♙', fidelidade:'♡', catalogo:'◇', usuarios:'♧', marca:'✦' };
const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const brl = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents / 100);
const decimal = cents => ((cents || 0) / 100).toFixed(2);
const dateBR = date => date.split('-').reverse().join('/');
const option = (value, label, selected) => `<option value="${e(value)}"${String(selected ?? '') === String(value) ? ' selected' : ''}>${e(label)}</option>`;
const input = (label, name, value = '', attrs = '') => `<label>${label}<input name="${name}" value="${e(value)}" ${attrs}></label>`;
const money = (label, name, value) => input(label, name, decimal(value), 'inputmode="decimal"');
const area = (label, name, value = '') => `<label class="wide">${label}<textarea name="${name}" rows="3">${e(value)}</textarea></label>`;
const select = (label, name, options) => `<label>${label}<select name="${name}">${options}</select></label>`;
const checkbox = (label, name, value) => `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${label}</label>`;
const blank = (title, description) => `<div class="empty"><div class="empty-icon">▤</div><strong>${title}</strong><p>${description}</p></div>`;
const badge = value => `<span class="badge" data-status="${e(value)}">${e(value)}</span>`;
const maps = address => `<a class="text-link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(address)}">Google Maps ↗</a>`;
const whatsapp = phone => `<a class="text-link" target="_blank" rel="noopener" href="https://wa.me/${e(phone)}">WhatsApp ↗</a>`;
const brand = logo => logo ? `<img class="brand-logo" alt="Delícias da Li" src="${e(logo)}">` : '<span class="brand-logo monogram">Li</span>';

function editor(page, title, id, contents, back = '/' + page) {
  return `<section class="panel editor"><h2>${title}</h2><form method="post" action="/${page}" class="form">
    <input type="hidden" name="id" value="${id || ''}">${contents}
    <div class="form-actions wide"><a class="button secondary" href="${back}">Voltar</a><button>Salvar</button></div>
  </form></section>`;
}

function customers(list, loyalty, edit, record) {
  const entries = list('clientes').filter(item => !loyalty || item.loyalty);
  if (edit) return editor('clientes', record.id ? 'Editar cliente' : 'Novo cliente', record.id,
    input('Nome','name',record.name,'required maxlength="120"') +
    input('Telefone com DDD','phone',record.phone,'type="tel" required') +
    area('Endereços completos (um por linha)','addresses',record.addresses?.join('\n')) +
    area('Observações','notes',record.notes) + checkbox('Cliente fidelidade','loyalty',record.loyalty));
  const orders = list('pedidos').filter(item => item.status === 'Concluído');
  return `<section class="panel"><div class="panel-head"><h2>${loyalty ? 'Clientes fidelidade' : 'Clientes cadastrados'}</h2><span class="count">${entries.length}</span></div>
  ${entries.length ? `<div class="cards">${entries.map(item => {
    const completed = orders.filter(order => order.customerId === item.id);
    return `<article class="card"><div class="card-head"><h3>${e(item.name)}</h3>${item.loyalty ? badge('Fidelidade') : ''}</div>
      <div class="muted">+${e(item.phone)}</div>
      ${item.addresses.map(address => `<p>${e(address)} · ${maps(address)}</p>`).join('')}
      ${loyalty ? `<p>${completed.length} pedido(s) concluído(s) · ${brl(completed.reduce((sum, order) => sum + order.total, 0))}</p>` : ''}
      ${item.notes ? `<p class="muted">${e(item.notes)}</p>` : ''}
      <div class="links">${whatsapp(item.phone)} <a class="text-link" href="/clientes?editar=${item.id}">Editar</a></div></article>`;
  }).join('')}</div>` : blank('Nenhum cliente nesta lista', loyalty ? 'Marque a opção de fidelidade no cadastro do cliente.' : 'Cadastre um cliente para começar a registrar pedidos.')}</section>`;
}

function products(list, edit, record, url) {
  if (edit) return editor('catalogo', record.id ? 'Editar produto' : 'Novo produto ou kit', record.id,
    input('Nome','name',record.name,'required') + input('Categoria','category',record.category,'required list="categories"') +
    '<datalist id="categories"><option>Kits</option><option>Bolos</option><option>Doces</option><option>Salgados</option><option>Ornamentos</option></datalist>' +
    money('Preço unitário (R$)','price',record.price) + checkbox('Disponível para pedidos','active',record.active ?? true) +
    area('Descrição e composição','description',record.description));
  const entries = list('catalogo');
  const category = url.searchParams.get('categoria');
  return `<section class="panel"><div class="panel-head"><h2>Catálogo</h2></div><div class="tabs">
    <a class="${category ? '' : 'selected'}" href="/catalogo">Todos</a>
    ${[...new Set(entries.map(item => item.category))].map(item => `<a class="${category === item ? 'selected' : ''}" href="/catalogo?categoria=${encodeURIComponent(item)}">${e(item)}</a>`).join('')}</div>
    <div class="cards">${entries.filter(item => !category || item.category === category).map(item => `<article class="card">
    <div class="card-head"><span class="badge">${e(item.category)}</span><strong class="price">${brl(item.price)}</strong></div>
    <h3>${e(item.name)}</h3><p class="muted">${e(item.description)}</p>
    <div class="links"><a class="text-link" href="/catalogo?editar=${item.id}">Editar</a>${item.active ? '' : ' · Inativo'}</div></article>`).join('')}</div></section>`;
}

function users(list, edit, record) {
  if (edit) return editor('usuarios', record.id ? 'Editar usuário' : 'Novo usuário', record.id,
    input('Nome','name',record.name,'required') + input('E-mail','email',record.email,'type="email" required') +
    input(record.id ? 'Nova senha (opcional)' : 'Senha','password','','type="password" minlength="8" maxlength="128" autocomplete="new-password"' + (record.id ? '' : ' required')) +
    select('Perfil','role', option('operador','Operador',record.role) + option('admin','Administrador',record.role)) +
    checkbox('Usuário ativo','active',record.active ?? true));
  return `<section class="panel"><div class="panel-head"><h2>Contas de acesso</h2></div><div class="cards">${list('usuarios').map(item => `<article class="card"><div class="card-head">
    <h3>${e(item.name)}</h3>${badge(item.active ? 'Ativo' : 'Inativo')}</div><p>${e(item.email)}</p>
    <p class="muted">${item.role === 'admin' ? 'Administrador' : 'Operador'}</p>
    <a class="text-link" href="/usuarios?editar=${item.id}">Editar</a></article>`).join('')}</div></section>`;
}

function orderEditor(list, order) {
  const clients = list('clientes');
  if (!clients.length) return `<section class="panel editor"><h2>Novo pedido</h2><p>Cadastre o cliente antes de criar o pedido.</p><a class="button" href="/clientes?novo=1">Cadastrar cliente</a></section>`;
  const products = list('catalogo');
  const rows = order.items || [{quantity: 1}];
  const itemRow = item => `<div class="item-row">
    ${select('Produto','product',option('','Selecione um produto',item.productId) + products.filter(p => p.active || p.id === item.productId).map(p => option(p.id,`${p.id === item.productId ? item.name : p.name} · ${brl(p.id === item.productId ? item.price : p.price)}`,item.productId)).join(''))}
    ${input('Qtd.','quantity',item.quantity,'type="number" min="1" max="999" required')}
    <button type="button" class="secondary remove-item" aria-label="Remover item">×</button></div>`;
  return editor('pedidos',order.id ? 'Editar pedido' : 'Novo pedido',order.id,
    select('Cliente','customerId',option('','Selecione um cliente',order.customerId) + clients.map(c => option(c.id,c.name,order.customerId)).join('')) +
    select('Status','status',statuses.map(s => option(s,s,order.status)).join('')) +
    select('Modalidade','method',['Entrega','Retirada'].map(s => option(s,s,order.method)).join('')) +
    `<label>Endereço da entrega<input name="address" list="address-list" value="${e(order.address)}"></label>
      <datalist id="address-list"></datalist><div id="client-addresses" hidden>${clients.map(c => `<span data-client="${c.id}">${e(JSON.stringify(c.addresses))}</span>`).join('')}</div>` +
    input('Data','date',order.date,'type="date" required') + input('Horário','start',order.start,'type="time" required') +
    input('Até (opcional)','end',order.end,'type="time"') +
    `<fieldset class="wide"><legend>Itens do pedido</legend><div id="items">${rows.map(itemRow).join('')}</div>
      <template id="item-template">${itemRow({quantity:1})}</template><button type="button" class="secondary" id="add-item">+ Adicionar item</button></fieldset>` +
    input('Tema','theme',order.theme) + input('Fatias','slices',order.slices) + input('Cores','colors',order.colors) +
    input('Dedicatória','dedication',order.dedication) + input('Recheio(s)','filling',order.filling,'list="fillings"') +
    `<datalist id="fillings">${fillings.map(f => option(f,f)).join('')}</datalist>` + area('Observações','notes',order.notes) +
    money('Acréscimos (R$)','extra',order.extra) + money('Taxa de entrega (R$)','fee',order.fee) +
    money('Desconto (R$)','discount',order.discount) + money('Sinal (R$)','deposit',order.deposit));
}
function receipt(list, get, url, logo) {
  const client = get('clientes', Number(url.searchParams.get('cliente')));
  const id = Number(url.searchParams.get('ficha'));
  const orders = id ? [get('pedidos',id)].filter(Boolean) : list('pedidos').filter(o => o.customerId === client?.id && o.status !== 'Cancelado');
  const customer = client || get('clientes', orders[0]?.customerId ?? 0);
  if (!orders.length) return blank('Nenhum pedido encontrado','Volte à lista e selecione um pedido.');
  const sum = key => brl(orders.reduce((total,o) => total + (o[key] || 0),0));
  return `<section class="panel receipt"><div class="panel-head">${brand(logo)}<h2>${id ? 'Ficha de pedido' : 'Pedido consolidado'}</h2>
    <button type="button" class="secondary print" id="print">Imprimir / PDF</button></div><div class="receipt-body">
    <h3>${e(customer?.name)} · +${e(customer?.phone)}</h3>
    ${orders.map(o => `<article class="receipt-order"><h3>Pedido #${o.id} · ${dateBR(o.date)} às ${e(o.start)}${o.end ? ' até ' + e(o.end) : ''}</h3>
      <p>${e(o.method)}${o.address ? ' · ' + e(o.address) : ''}</p>
      ${[['Tema',o.theme],['Fatias',o.slices],['Cores',o.colors],['Dedicatória',o.dedication],['Recheio',o.filling],['Observações',o.notes]].filter(([,value]) => value).map(([label,value]) => `<p><strong>${label}</strong> · ${e(value)}</p>`).join('')}
      <table><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>
      ${o.items.map(i => `<tr><td>${e(i.name)}</td><td>${i.quantity}</td><td>${brl(i.price)}</td><td>${brl(i.price*i.quantity)}</td></tr>`).join('')}</tbody></table>
      <p>Acréscimos ${brl(o.extra)} · Taxa ${brl(o.fee)} · Desconto ${brl(o.discount)} · Sinal ${brl(o.deposit)} · <strong>Total ${brl(o.total)}</strong></p></article>`).join('')}
    <h3>Resumo financeiro</h3><p>Itens ${sum('subtotal')} · Acréscimos ${sum('extra')} · Entregas ${sum('fee')} · Descontos ${sum('discount')}</p>
    <p>Total ${sum('total')} · Sinal ${sum('deposit')} · <strong>Restante ${brl(orders.reduce((sum,o) => sum+o.total-o.deposit,0))}</strong></p></div></section>`;
}
function orders(list, get, url) {
  const all = list('pedidos');
  const open = all.filter(o => !['Concluído','Cancelado'].includes(o.status));
  const closed = url.searchParams.get('historico') === '1';
  const query = (url.searchParams.get('busca') || '').trim().toLocaleLowerCase('pt-BR');
  const shown = (closed ? all.filter(o => !open.includes(o)) : open).filter(o => !query ||
    [o.id,get('clientes',o.customerId)?.name,...o.items.map(i => i.name)].some(value => String(value ?? '').toLocaleLowerCase('pt-BR').includes(query)))
    .sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start));
  const metrics = [
    ['▤','Em andamento',open.length,'pink'],
    ['◷','Em produção',open.filter(o => o.status === 'Em produção').length,'peach'],
    ['↗','Saiu para entrega',open.filter(o => o.status === 'Saiu para entrega').length,'mint'],
    ['R$','Total em aberto',brl(open.reduce((sum,o) => sum+o.total-o.deposit,0)),'soft']
  ];
  return `<div class="metrics">${metrics.map(([icon,label,value,color]) => `<article class="metric"><span class="metric-icon ${color}">${icon}</span><span>${label}</span><strong>${value}</strong></article>`).join('')}</div>
    <section class="panel"><div class="panel-head"><div><h2>Fila de pedidos</h2><p class="muted">Acompanhe a produção e as entregas.</p></div>
    <form class="search" method="get" action="/pedidos">${closed ? '<input type="hidden" name="historico" value="1">' : ''}<input name="busca" aria-label="Buscar pedidos" placeholder="Buscar cliente ou pedido" value="${e(query)}"><button class="secondary">Buscar</button></form></div>
    <div class="tabs"><a class="${closed ? '' : 'selected'}" href="/pedidos">Em andamento <span>${open.length}</span></a><a class="${closed ? 'selected' : ''}" href="/pedidos?historico=1">Histórico <span>${all.length-open.length}</span></a></div>
    ${shown.length ? `<div class="table-scroll"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Data e horário</th><th>Status</th><th>Total</th><th>Ações</th></tr></thead><tbody>
    ${shown.map(o => { const c = get('clientes',o.customerId); return `<tr><td><strong>#${o.id}</strong><div class="muted">${e(o.items.map(i => i.name).join(', '))}</div></td>
    <td><strong>${e(c?.name)}</strong><div class="links">${c ? whatsapp(c.phone) : ''} ${o.address ? maps(o.address) : ''}</div></td>
    <td>${dateBR(o.date)} · ${e(o.start)}${o.end ? '–' + e(o.end) : ''}<div class="muted">${e(o.method)}</div></td>
    <td>${badge(o.status)}</td><td><strong>${brl(o.total)}</strong></td><td><div class="links"><a class="text-link" href="/pedidos?editar=${o.id}">Editar</a>
    <a class="text-link" href="/pedidos?ficha=${o.id}">Ficha</a><a class="text-link" href="/pedidos?cliente=${o.customerId}">Consolidado</a></div></td></tr>`; }).join('')}</tbody></table></div>`
    : blank(query ? 'Nenhum resultado encontrado' : closed ? 'Histórico vazio' : 'Nenhum pedido em andamento', query ? 'Tente buscar por outro termo.' : closed ? 'Pedidos concluídos e cancelados aparecem aqui.' : 'Use o botão Novo pedido para registrar uma encomenda.')}</section>`;
}

export function render({page,user,first,url,error,body,list,get,logo}) {
  const notice = error ? `<p class="notice error" role="alert">${e(error)}</p>` : url.searchParams.has('salvo') ? '<p class="notice" role="status">Alterações salvas.</p>' : '';
  const loginPage = page === 'login';
  let content;
  if (loginPage) {
    content = `<main class="login"><section class="panel"><div class="login-brand">${brand(logo)}<strong>Delícias da Li</strong></div>
      <h1>${first ? 'Crie sua conta administradora' : 'Entre no sistema'}</h1>
      ${notice}${url.searchParams.has('created') ? '<p class="notice">Conta criada. Entre com seu e-mail e senha.</p>' : ''}
      <form method="post" action="/login" class="form">
      ${first ? input('Seu nome','name',body?.get('name'),'required autocomplete="name"') : ''}
      ${input('E-mail','email',body?.get('email'),'required type="email" autocomplete="username"')}
      ${input('Senha','password','','required type="password" minlength="8" maxlength="128" autocomplete="' + (first ? 'new-password' : 'current-password') + '"')}
      <button>${first ? 'Criar conta' : 'Entrar'}</button></form></section></main>`;
  } else {
    const editId = Number(url.searchParams.get('editar') || body?.get('id'));
    const edit = url.searchParams.has('novo') || Boolean(editId) || Boolean(error && body && ['clientes','pedidos','catalogo','usuarios'].includes(page));
    const record = (editId && get(page,editId)) || {};
    if (error && body && edit) {
      const editableFields = {
        clientes: ['name','phone','notes'],
        catalogo: ['name','category','description'],
        usuarios: ['name','email','role'],
        pedidos: ['customerId','status','method','address','date','start','end','theme','slices','colors','dedication','filling','notes']
      };
      for (const key of editableFields[page]) record[key] = body.get(key) || '';
      if (page === 'clientes') {
        record.addresses = (body.get('addresses') || '').split('\n');
        record.loyalty = body.has('loyalty');
      }
      if (['catalogo','usuarios'].includes(page)) record.active = body.has('active');
      for (const key of ['price','fee','extra','discount','deposit']) {
        if (page === 'catalogo' && key === 'price' || page === 'pedidos' && key !== 'price') {
          record[key] = Math.round(Number((body.get(key) || '').replace(',','.')) * 100);
        }
      }
      if (page === 'pedidos') {
        const saved = record.items || [];
        record.items = body.getAll('product').slice(0,50).map((product,index) => {
          const existing = saved.find(item => item.productId === Number(product));
          const current = get('catalogo',Number(product));
          return { productId: Number(product), name: existing?.name ?? current?.name,
            price: existing?.price ?? current?.price, quantity: body.getAll('quantity')[index] };
        });
      }
    }
    const report = page === 'pedidos' && (url.searchParams.has('ficha') || url.searchParams.has('cliente'));
    const sections = Object.keys(labels).filter(key => user.role === 'admin' || !['usuarios','marca'].includes(key));
    const descriptions = {pedidos:'Gerencie suas encomendas, retiradas e entregas.',clientes:'Mantenha os contatos e endereços à mão.',fidelidade:'Acompanhe os clientes cadastrados no programa.',catalogo:'Gerencie os itens e os preços do cardápio.',usuarios:'Controle quem pode acessar o sistema.',marca:'Personalize a logo do Delícias da Li.'};
    const actions = {pedidos:'Novo pedido',clientes:'Novo cliente',catalogo:'Novo produto',usuarios:'Novo usuário'};
    let section;
    if (report) section = receipt(list,get,url,logo);
    else if (page === 'pedidos') section = edit ? orderEditor(list,record) : orders(list,get,url);
    else if (page === 'clientes' || page === 'fidelidade') section = customers(list,page === 'fidelidade',edit,record);
    else if (page === 'catalogo') section = products(list,edit,record,url);
    else if (page === 'usuarios') section = users(list,edit,record);
    else if (page === 'marca') section = editor('marca','Logo do sistema',null,
      `<div class="wide logo-preview">${brand(logo)}</div><label class="wide">Selecionar imagem (PNG, JPG ou WebP, até 500 KB)<input id="logo-file" type="file" accept="image/png,image/jpeg,image/webp"></label>
      <input id="logo-data" type="hidden" name="logo" value="${e(logo)}"><button type="button" class="secondary" id="remove-logo">Remover logo</button>`, '/');
    content = `<div class="layout"><aside class="sidebar"><a href="/" class="brand">${brand(logo)}<span><strong>Delícias da Li</strong><small>Doces e salgados</small></span></a>
      <nav aria-label="Menu principal">${sections.map(key => `<a href="/${key}" ${page === key ? 'aria-current="page"' : ''}><span aria-hidden="true">${icons[key]}</span>${labels[key]}</a>`).join('')}</nav>
      <div class="account"><span class="avatar">${e(user.name.slice(0,1).toUpperCase())}</span><div><strong>${e(user.name)}</strong><small>${user.role === 'admin' ? 'Administrador' : 'Operador'}</small></div>
      <form method="post" action="/sair"><button class="logout" title="Sair" aria-label="Sair">↗</button></form></div></aside>
      <main class="workspace"><header class="page-head"><div><h1>${labels[page] || 'Delícias da Li'}</h1><p>${descriptions[page] || ''}</p></div>
      ${!edit && !report && actions[page] ? `<a class="button" href="/${page}?novo=1">+ ${actions[page]}</a>` : ''}
      ${report ? '<a class="button secondary" href="/pedidos">Voltar aos pedidos</a>' : ''}</header>${notice}${section || ''}</main></div>`;
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${labels[page] ? labels[page] + ' · ' : ''}Delícias da Li</title><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head><body>${content}</body></html>`;
}
