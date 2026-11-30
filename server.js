import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { catalog } from './catalog.js';
import { render, statuses } from './views.js';
import { alertSummary, can, loyaltyBalance, permissionFields } from './operations.js';
import { exportBackup, maxBackup, previousBackup, restoreBackup, validBackup } from './backup.js';
import { businessDate, completionDate, costFields, isDate, productCost, paymentMethods, paymentTypes, reportData, reportCsv } from './finance.js';

const directory = process.env.DATA_DIR || 'data';
mkdirSync(directory, { recursive: true });
const db = new DatabaseSync(join(directory, 'delicias.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS records (
    id INTEGER PRIMARY KEY, kind TEXT NOT NULL, value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);
const getSetting = key => db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value;
const setting = (key, value) => db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(key, value);
const decode = row => row && { ...JSON.parse(row.value), id: row.id };
const list = kind => db.prepare('SELECT id,value FROM records WHERE kind=? ORDER BY id').all(kind).map(decode);
const get = (kind, id) => decode(db.prepare('SELECT id,value FROM records WHERE kind=? AND id=?').get(kind, id));
const scheduledOrders = db.prepare(`
  SELECT json_extract(value,'$.status') AS status, json_extract(value,'$.date') AS date,
    json_extract(value,'$.start') AS start, json_extract(value,'$.end') AS end
  FROM records WHERE kind='pedidos'
`);
const readAlerts = () => alertSummary(scheduledOrders.all());
function save(kind, value, id) {
  if (id) db.prepare('UPDATE records SET value=? WHERE kind=? AND id=?').run(JSON.stringify(value), kind, id);
  else return Number(db.prepare('INSERT INTO records(kind,value) VALUES (?,?)').run(kind, JSON.stringify(value)).lastInsertRowid);
  return id;
}
if (!getSetting('catalog')) {
  db.exec('BEGIN IMMEDIATE');
  if (!getSetting('catalog')) {
    for (const [category, name, description, price] of catalog) {
      save('catalogo', { name, category, description, price: price * 100, active: true });
    }
    setting('catalog', '1');
  }
  db.exec('COMMIT');
}

const pages = new Set(['dashboard','pedidos','clientes','fidelidade','catalogo','usuarios','configuracoes','relatorios','agenda','orcamentos']);
const stylesheet = readFileSync(new URL('./public/style.css', import.meta.url));
const theme = readFileSync(new URL('./public/theme.js', import.meta.url));
const script = readFileSync(new URL('./public/app.js', import.meta.url));
const must = (test, message) => { if (!test) throw new InputError(message); };
class InputError extends Error {}

function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
function authenticate(password, stored) {
  return timingSafeEqual(Buffer.from(passwordHash(password, stored.split(':')[0])), Buffer.from(stored));
}
function login(res, user) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(token, user.id, Date.now() + 43200000);
  res.setHeader('Set-Cookie', `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`);
}
async function readBody(req, limit) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    must(size <= limit, 'Arquivo ou formulário muito grande.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}
async function form(req, limit = 1500000) {
  must(req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'), 'Formato inválido.');
  return new URLSearchParams(await readBody(req, limit));
}
function fields(body) {
  return {
    str(name, max = 2000) {
      const value = (body.get(name) || '').trim();
      must(value.length <= max, 'Um dos campos excede o limite de tamanho.');
      return value;
    },
    money: name => parseMoney(body.get(name))
  };
}
function parseMoney(raw) {
  const value = (raw || '0').trim().replace(',', '.');
  must(/^\d{1,7}(\.\d{1,2})?$/.test(value), 'Informe valores válidos em reais.');
  return Math.round(Number(value) * 100);
}
function parsePayments(body) {
  const dates = body.getAll('paymentDate');
  const methods = body.getAll('paymentMethod');
  const types = body.getAll('paymentType');
  const amounts = body.getAll('paymentAmount');
  must(dates.length <= 50 && [methods, types, amounts].every(values => values.length === dates.length), 'Confira os lançamentos de pagamento.');
  return dates.flatMap((date, index) => {
    const method = methods[index];
    const type = types[index];
    const amount = parseMoney(amounts[index]);
    if (!date && !method && !type && !amount) return [];
    must((isDate(date) && date <= businessDate() && paymentMethods.includes(method))
      && paymentTypes.includes(type) && amount > 0, 'Informe data, forma, tipo e valor de cada pagamento recebido.');
    return [{ date, method, type, amount }];
  });
}
function writeRecord(page, body, user) {
  const { str, money } = fields(body);
  const id = Number(str('id'));
  const existing = id ? get(page, id) : null;
  must(!id || existing, 'Registro não encontrado.');
  let value;
  const quote = page === 'orcamentos';
  if (page === 'clientes') {
    const phone = str('phone', 30).replace(/\D/g, '');
    must(/^(?:55)?\d{10,11}$/.test(phone), 'Informe o telefone com DDD.');
    const addresses = str('addresses').split('\n').map(line => line.trim()).filter(Boolean);
    value = { name: str('name', 120), phone: phone.length <= 11 ? '55' + phone : phone,
      addresses, loyalty: body.has('loyalty'), notes: str('notes'), loyaltyHistory: existing?.loyaltyHistory || [] };
  } else if (page === 'catalogo') {
    value = { name: str('name', 120), category: str('category', 60), description: str('description'),
      price: money('price'), active: body.has('active'),
      costs: Object.keys(costFields).some(key => body.get(key)?.trim())
        ? Object.fromEntries(Object.keys(costFields).map(key => [key,money(key)])) : null };
    must(value.category, 'Informe a categoria.');
  } else if (page === 'usuarios') {
    const email = str('email', 150).toLowerCase();
    const role = str('role');
    const password = body.get('password') || '';
    must(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Informe um e-mail válido.');
    must(!list('usuarios').some(item => item.email === email && item.id !== id), 'Este e-mail já está cadastrado.');
    const active = body.has('active');
    must(['admin','operador'].includes(role), 'Perfil inválido.');
    must(id !== user.id || (active && role === 'admin'), 'Sua conta precisa permanecer ativa e administradora.');
    must((existing && !password) || (password.length >= 8 && password.length <= 128), 'Use uma senha de 8 a 128 caracteres.');
    const permissions = body.has('permissionsForm')
      ? Object.fromEntries(Object.keys(permissionFields).map(key => [key, body.has(key)])) : existing?.permissions;
    value = { name: str('name', 120), email, role, active, permissions, hash: password ? passwordHash(password) : existing.hash };
    must(value.name, 'Informe o nome.');
    if (existing && (password || !active)) db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
  } else if (page === 'pedidos' || quote) {
    const customer = get('clientes', Number(str('customerId')));
    must(customer, 'Selecione um cliente.');
    const dates = { date: str('date'), start: str('start'), end: str('end') };
    must(isDate(dates.date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(dates.start)
      && (!dates.end || (/^([01]\d|2[0-3]):[0-5]\d$/.test(dates.end) && dates.end >= dates.start)), 'Informe uma data e horário válidos.');
    const address = str('address');
    const method = str('method');
    must(['Entrega','Retirada'].includes(method) && (method === 'Retirada' || address), 'Informe o endereço da entrega.');
    const status = str('status');
    must((quote ? ['Rascunho','Enviado','Recusado'] : statuses).includes(status), 'Status inválido.');
    must(!quote || existing?.status !== 'Convertido', 'Este orçamento já foi convertido em pedido.');
    const quantities = body.getAll('quantity');
    const products = body.getAll('product');
    must(products.length > 0 && products.length <= 50 && products.length === quantities.length, 'Inclua de 1 a 50 itens.');
    const items = products.map((productId, index) => {
      const product = get('catalogo', Number(productId));
      const saved = existing?.items.find(item => item.productId === Number(productId));
      const quantity = Number(quantities[index]);
      must((product?.active || saved) && Number.isInteger(quantity) && quantity >= 1 && quantity <= 999, 'Confira os produtos e as quantidades.');
      return { ...(saved || { productId: product.id, name: product.name, price: product.price,
        unitCost: product.costs ? productCost(product.costs) : null }), quantity };
    });
    const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);
    const extra = money('extra'), fee = method === 'Entrega' ? money('fee') : 0;
    const editPayments = !quote && can(user,'payments');
    const deposit = editPayments && body.has('replaceDeposit') ? 0 : (existing?.deposit || 0);
    const discount = money('discount');
    const expectedPayment = str('expectedPayment', 60);
    must(!expectedPayment || paymentMethods.includes(expectedPayment), 'Selecione uma forma de pagamento válida.');
    const payments = editPayments ? parsePayments(body) : (existing?.payments || []);
    const paid = payments.reduce((sum, payment) => sum + payment.amount, deposit);
    const total = subtotal + extra + fee - discount;
    must(total >= 0 && paid <= total, 'O desconto e os pagamentos precisam respeitar o total do pedido.');
    const today = businessDate();
    const completedDate = status !== 'Concluído' ? null
      : existing?.status === 'Concluído' ? completionDate(existing) : today;
    const approval = str('approval') || existing?.approval || 'Pendente';
    must(['Pendente','Aprovada','Solicitar ajustes'].includes(approval), 'Status de aprovação inválido.');
    const referenceFields = ['reference','reference2'];
    const references = Object.fromEntries(referenceFields.map(key => [key,
      body.has(key) ? imageField(body, key, 'Foto de referência') : existing?.[key] || '']));
    const deliveryCost = method !== 'Entrega' ? 0 : !can(user,'finance') ? existing?.deliveryCost ?? null
      : body.has('deliveryCost') ? (str('deliveryCost') ? money('deliveryCost') : null) : existing?.deliveryCost ?? null;
    value = { customerId: customer.id, ...dates, address: method === 'Entrega' ? address : '', method, status, items,
      theme: str('theme'), slices: str('slices'), colors: str('colors'), dedication: str('dedication'),
      filling: str('filling'), notes: str('notes'), extra, fee, deposit, discount, subtotal, total, expectedPayment, payments,
      ...references, approval, approvalDate: approval === 'Aprovada' ? existing?.approvalDate || today : null, deliveryCost,
      completedDate, createdDate: existing ? (existing.createdDate || existing.date) : today };
  }
  if (page !== 'pedidos' && !quote) must(value.name, 'Informe o nome.');
  save(page, value, id);
}

function convertQuote(body) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const quote = get('orcamentos', Number(body.get('id')));
    must(quote && ['Rascunho','Enviado'].includes(quote.status), 'Este orçamento não está disponível para conversão.');
    const orderId = save('pedidos', { ...quote, status: 'Confirmado', createdDate: businessDate(), quoteId: quote.id });
    save('orcamentos', { ...quote, status: 'Convertido', orderId }, quote.id);
    db.exec('COMMIT');
    return orderId;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
function redeemLoyalty(body) {
  const customer = get('clientes', Number(body.get('id')));
  const threshold = companySettings().loyaltyThreshold || 5;
  const note = fields(body).str('benefit', 160);
  must(customer?.loyalty && note && loyaltyBalance(customer, list('pedidos'), threshold).available > 0,
    'Informe o benefício e confira se o cliente tem um resgate disponível.');
  const history = customer.loyaltyHistory || [];
  save('clientes', { ...customer, loyaltyHistory: [...history, { date: businessDate(), note }] }, customer.id);
}
function setUserActivity(body, user) {
  const account = get('usuarios', Number(body.get('id')));
  must(account && account.id !== user.id, 'Sua própria conta precisa permanecer ativa.');
  const action = body.get('action');
  must(['ativar','inativar'].includes(action), 'Ação inválida.');
  save('usuarios', { ...account, active: action === 'ativar' }, account.id);
  if (action === 'inativar') db.prepare('DELETE FROM sessions WHERE user_id=?').run(account.id);
}
function companySettings() {
  return { logo: getSetting('logo') || '', ...JSON.parse(getSetting('company') || '{}') };
}
function imageField(body, name, label) {
  const image = body.get(name) || '';
  if (!image) return '';
  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
  must(match, `${label}: selecione uma imagem PNG, JPG ou WebP.`);
  must(Buffer.byteLength(match[1], 'base64') <= 500000, `${label}: use uma imagem de até 500 KB.`);
  return image;
}
function saveCompany(body) {
  const { str } = fields(body);
  const logo = imageField(body, 'logo', 'Logo');
  const pixQr = imageField(body, 'pixQr', 'QR Code Pix');
  const cnpj = str('cnpj', 24);
  must(!cnpj || /^(?:[A-Z0-9]{12}\d{2}|[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2})$/i.test(cnpj), 'Informe um CNPJ com 14 caracteres, com ou sem pontuação.');
  const pixKey = str('pixKey', 150);
  const showPix = body.has('showPix');
  must(!showPix || pixKey || pixQr, 'Adicione o QR Code ou a chave Pix para exibir nas fichas.');
  const loyaltyThreshold = Number(str('loyaltyThreshold') || companySettings().loyaltyThreshold || 5);
  must(Number.isInteger(loyaltyThreshold) && loyaltyThreshold >= 1 && loyaltyThreshold <= 99, 'Informe uma meta de fidelidade de 1 a 99 compras.');
  setting('company', JSON.stringify({
    logo, cnpj: cnpj.toUpperCase(), legalName: str('legalName', 160), tradeName: str('tradeName', 120),
    pixKey, pixQr, loyaltyThreshold, pixHolder: str('pixHolder', 120), showPix
  }));
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  const url = new URL('http://localhost' + req.url);
  const route = url.pathname.slice(1) || 'dashboard';
  const page = route === 'marca' ? 'configuracoes' : route;
  const send = (type, body, status = 200) => { res.writeHead(status, { 'Content-Type': type }); res.end(body); };
  const redirect = path => { res.writeHead(303, { Location: path }); res.end(); };
  if (page === 'style.css') return send('text/css; charset=utf-8', stylesheet);
  if (page === 'app.js') return send('text/javascript; charset=utf-8', script);
  if (page === 'theme.js') return send('text/javascript; charset=utf-8', theme);
  if (page === 'health') return send('text/plain', 'ok');
  const token = req.headers.cookie?.match(/(?:^|; )session=([0-9a-f]{64})(?:;|$)/)?.[1];
  const currentUser = () => {
    const session = token && db.prepare('SELECT user_id FROM sessions WHERE token=? AND expires>?').get(token, Date.now());
    return session && get('usuarios', session.user_id);
  };
  let user = currentUser();
  let authorized = user?.active;
  const adminOnly = ['configuracoes','usuarios','backup'].includes(page);
  if (adminOnly && authorized && user.role !== 'admin') return send('text/plain', 'Acesso restrito.', 403);
  if (authorized && page === 'catalogo' && req.method === 'POST' && !can(user,'prices')) {
    return send('text/plain', 'Acesso restrito.', 403);
  }
  const financeOnly = ['dashboard','relatorios'].includes(page);
  if (authorized && financeOnly && !can(user,'finance')) {
    return route ? send('text/plain', 'Acesso restrito.', 403) : redirect('/agenda');
  }
  const first = !db.prepare("SELECT 1 FROM records WHERE kind='usuarios' LIMIT 1").get();
  let body;
  const display = (error, status = 200) => {
    const currentPage = authorized ? page : 'login';
    return send('text/html; charset=utf-8', render({ page: currentPage, user: authorized ? user : null, first,
      url, error, body, list, get, alerts: authorized ? readAlerts() : null, company: companySettings() }), status);
  };
  try {
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      must(!origin || new URL(origin).host === req.headers.host, 'Origem inválida.');
      if (page === 'backup') {
        if (!authorized) return send('application/json; charset=utf-8', JSON.stringify({ message:'Entre como administrador.' }), 401);
        must(req.headers['content-type']?.startsWith('application/json'), 'Formato inválido.');
        const raw = await readBody(req, maxBackup);
        user = currentUser();
        must(user?.active && user.role === 'admin', 'Entre novamente como administrador.');
        let request;
        try { request = JSON.parse(raw); } catch { throw new InputError('Arquivo de backup inválido.'); }
        const password = request?.password;
        must(typeof password === 'string' && password.length <= 128 && authenticate(password, user.hash), 'Senha de administrador inválida.');
        must(validBackup(request?.backup), 'O arquivo não é um backup compatível ou está incompleto.');
        restoreBackup(db, directory, request.backup);
        res.setHeader('Set-Cookie', 'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return send('application/json; charset=utf-8', JSON.stringify({ message:'Backup restaurado. Entre com uma conta do backup.' }));
      }
      body = await form(req, ['configuracoes','pedidos','orcamentos'].includes(page) ? 4200000 : undefined);
      user = currentUser();
      authorized = user?.active;
      if (page === 'login') {
        if (authorized) return redirect('/');
        const { str } = fields(body);
        const email = str('email', 150).toLowerCase();
        const password = body.get('password') || '';
        must(password.length <= 128, 'Senha inválida.');
        if (!db.prepare("SELECT 1 FROM records WHERE kind='usuarios' LIMIT 1").get()) {
          const name = str('name', 120);
          must(name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && password.length >= 8, 'Informe nome, e-mail válido e senha com pelo menos 8 caracteres.');
          save('usuarios', { name, email, role: 'admin', active: true, hash: passwordHash(password) });
          return redirect('/login?created=1');
        }
        const account = list('usuarios').find(item => item.email === email && item.active);
        must(account && authenticate(password, account.hash), 'E-mail ou senha inválidos.');
        login(res, account);
        return redirect('/');
      }
      if (!authorized) return redirect('/login');
      if (page === 'sair') {
        db.prepare('DELETE FROM sessions WHERE token=?').run(token);
        res.setHeader('Set-Cookie', 'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return redirect('/login');
      }
      if (adminOnly && user.role !== 'admin') return send('text/plain', 'Acesso restrito.', 403);
      if (page === 'catalogo' && !can(user,'prices')) return send('text/plain', 'Acesso restrito.', 403);
      if (page === 'configuracoes') saveCompany(body);
      else if (page === 'orcamentos' && body.get('action') === 'converter') return redirect('/pedidos?editar=' + convertQuote(body) + '&salvo=1');
      else if (page === 'fidelidade') redeemLoyalty(body);
      else if (page === 'usuarios' && body.has('action')) setUserActivity(body, user);
      else if (['pedidos','clientes','catalogo','usuarios','orcamentos'].includes(page)) writeRecord(page, body, user);
      else return send('text/plain', 'Página não encontrada.', 404);
      return redirect('/' + page + '?salvo=1');
    }
    if (req.method !== 'GET') return send('text/plain', 'Método inválido.', 405);
    if (!authorized && page !== 'login') return redirect('/login');
    if (authorized && page === 'login') return redirect('/');
    if (page === 'alertas') return send('application/json; charset=utf-8', JSON.stringify(readAlerts()));
    if (page === 'backup') {
      let snapshot;
      try {
        snapshot = url.searchParams.has('anterior') ? previousBackup(directory) : JSON.stringify(exportBackup(db));
      } catch (error) {
        if (error.code === 'ENOENT') return send('text/plain; charset=utf-8', 'Ainda não há uma restauração anterior.', 404);
        throw error;
      }
      res.setHeader('Content-Disposition', `attachment; filename="delicias-backup-${businessDate()}${url.searchParams.has('anterior') ? '-anterior' : ''}.json"`);
      return send('application/json; charset=utf-8', snapshot);
    }
    if (page === 'catalogo' && (url.searchParams.has('editar') || url.searchParams.has('novo')) && !can(user,'prices')) {
      return send('text/plain; charset=utf-8', 'Acesso restrito.', 403);
    }
    if (route === 'marca') return redirect('/configuracoes');
    if (page === 'relatorios' && url.searchParams.get('formato') === 'csv') {
      const data = reportData(list, url.searchParams);
      if (data.error) return display(undefined, 400);
      res.setHeader('Content-Disposition', `attachment; filename="delicias-${data.axis}.csv"`);
      return send('text/csv; charset=utf-8', reportCsv(data));
    }
    if (page !== 'login' && !pages.has(page)) return send('text/plain', 'Página não encontrada.', 404);
    return display();
  } catch (error) {
    if (page === 'backup') {
      if (!(error instanceof InputError)) console.error(error);
      return send('application/json; charset=utf-8', JSON.stringify({
        message: error instanceof InputError ? error.message : 'Não foi possível concluir a operação de backup.'
      }), error instanceof InputError ? 400 : 500);
    }
    if (error instanceof InputError) return display(error.message, 400);
    console.error(error);
    return send('text/plain; charset=utf-8', 'Erro ao processar a solicitação.', 500);
  }
});
server.listen(Number(process.env.PORT || 3001), process.env.HOST || '127.0.0.1', () => console.log('Delícias da Li pronta na porta', server.address().port));
