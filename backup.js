import { receiptBytes } from './purchase-tools.js';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDate } from './finance.js';
import { units } from './sales-tools.js';
import { statuses } from './ui.js';

const format = 'delicias-da-li';
export const maxBackup = 64 * 1024 * 1024;
const measure = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1e8;
const text = value => typeof value === 'string';
const integer = value => Number.isSafeInteger(value) && value >= 0;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const strings = values => Array.isArray(values) && values.every(text);
const optional = (value, check) => value == null || check(value);
const image = value => text(value) && (!value || (value.length < 700000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)));
const date = value => text(value) && isDate(value);
const clock = value => text(value) && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function validRecord(kind, value) {
  if (!object(value)) return false;
  if (['compras','compras_excluidos'].includes(kind)) {
    return date(value.date) && text(value.supplier) && text(value.note)
      && Array.isArray(value.items) && value.items.length > 0 && value.items.length <= 60
      && value.items.every(item => object(item) && integer(item.ingredientId) && text(item.name) && units.includes(item.unit)
        && measure(item.quantity) && item.quantity > 0 && integer(item.amount))
      && integer(value.total) && value.total === value.items.reduce((sum,item) => sum + item.amount,0);
  }
  if (kind === 'notas_compra') {
    return integer(value.purchaseId) && text(value.name) && Boolean(receiptBytes(value.type,value.data));
  }
  if (kind === 'clientes') {
    return text(value.name) && /^55\d{10,11}$/.test(value.phone) && strings(value.addresses)
      && optional(value.loyaltyHistory, rows => Array.isArray(rows) && rows.every(row => object(row) && date(row.date) && text(row.note)));
  }
  if (kind === 'ingredientes') return text(value.name) && units.includes(value.unit) && measure(value.stock);
  if (['catalogo','catalogo_excluidos'].includes(kind)) {
    return text(value.name) && text(value.category) && text(value.description) && integer(value.price)
      && optional(value.menuPhoto,image)
      && optional(value.recipe, recipe => object(recipe) && integer(recipe.yield) && recipe.yield > 0
        && Array.isArray(recipe.ingredients) && recipe.ingredients.every(item => object(item) && integer(item.id) && measure(item.amount) && item.amount > 0))
      && optional(value.costs, costs => object(costs) && ['ingredients','packaging','labor'].every(key => integer(costs[key])));
  }
  if (kind === 'usuarios') {
    return text(value.name) && text(value.email) && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(value.hash)
      && ['admin','operador'].includes(value.role) && typeof value.active === 'boolean';
  }
  if (!['pedidos','pedidos_excluidos','orcamentos'].includes(kind)) return false;
  return integer(value.customerId) && date(value.date) && clock(value.start) && (!value.end || clock(value.end))
    && ['Entrega','Retirada'].includes(value.method) && (kind === 'orcamentos' ? ['Rascunho','Enviado','Convertido','Recusado'].includes(value.status) : statuses.includes(value.status))
    && ['subtotal','extra','fee','discount','deposit','total'].every(key => integer(value[key]))
    && Array.isArray(value.items) && value.items.length > 0 && value.items.length <= 50
    && value.items.every(item => object(item) && integer(item.productId) && text(item.name) && integer(item.quantity) && item.quantity > 0 && integer(item.price)
      && optional(item.unitCost,integer))
    && optional(value.payments, rows => Array.isArray(rows) && rows.every(row => object(row) && date(row.date) && text(row.method) && text(row.type) && integer(row.amount)))
    && optional(value.fillings, rows => Array.isArray(rows) && rows.length <= 30 && rows.every(row =>
      object(row) && text(row.name) && row.name.trim() && row.name.length <= 2000 && integer(row.amount)))
    && optional(value.completedDate,date) && optional(value.createdDate,date)
    && optional(value.proof, proof => object(proof) && text(proof.recipient) && date(proof.date) && clock(proof.time)
      && text(proof.recordedBy) && optional(proof.items,strings))
    && optional(value.reference,image) && optional(value.reference2,image);
}

export function exportBackup(db) {
  db.exec('BEGIN');
  try {
    const records = db.prepare('SELECT id,kind,value FROM records ORDER BY id').all()
      .map(row => ({ ...row, value: JSON.parse(row.value) }));
    const settings = db.prepare('SELECT key,value FROM settings ORDER BY key').all();
    const result = { format, version: 1, createdAt: new Date().toISOString(), records, settings };
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
export function validBackup(snapshot) {
  if (!object(snapshot) || snapshot.format !== format || snapshot.version !== 1
    || !Array.isArray(snapshot.records) || !Array.isArray(snapshot.settings)) return false;
  const ids = new Set();
  const customerIds = new Set();
  const ingredientIds = new Set();
  const purchaseIds = new Set();
  const emails = new Set();
  const keys = new Set();
  let admin = false;
  for (const row of snapshot.records) {
    if (!object(row) || !integer(row.id) || !row.id || ids.has(row.id) || !validRecord(row.kind,row.value)) return false;
    ids.add(row.id);
    if (row.kind === 'clientes') customerIds.add(row.id);
    if (row.kind === 'ingredientes') ingredientIds.add(row.id);
    if (['compras','compras_excluidos'].includes(row.kind)) purchaseIds.add(row.id);
    if (row.kind === 'usuarios') {
      if (emails.has(row.value.email)) return false;
      emails.add(row.value.email);
      admin ||= row.value.role === 'admin' && row.value.active;
    }
  }
  if (!admin || snapshot.records.some(row => ['pedidos','pedidos_excluidos','orcamentos'].includes(row.kind) && !customerIds.has(row.value.customerId))) return false;
  if (snapshot.records.some(row => ['catalogo','catalogo_excluidos'].includes(row.kind)
    && row.value.recipe?.ingredients.some(item => !ingredientIds.has(item.id)))) return false;
  if (snapshot.records.some(row => (['compras','compras_excluidos'].includes(row.kind) && row.value.items.some(item => !ingredientIds.has(item.ingredientId)))
    || (row.kind === 'notas_compra' && !purchaseIds.has(row.value.purchaseId)))) return false;
  for (const row of snapshot.settings) {
    if (!object(row) || !['catalog','logo','company'].includes(row.key) || keys.has(row.key) || !text(row.value)) return false;
    keys.add(row.key);
    if (row.key === 'logo' && !image(row.value)) return false;
    if (row.key === 'catalog' && row.value !== '1') return false;
    if (row.key === 'company') {
      try {
        const company = JSON.parse(row.value);
        if (!object(company) || !['logo','pixQr'].every(key => optional(company[key],image))) return false;
      } catch {
        return false;
      }
    }
  }
  return keys.has('catalog');
}

export function restoreBackup(db, directory, snapshot) {
  const prior = join(directory, 'anterior-a-restauracao.json');
  const temporary = prior + '.tmp';
  writeFileSync(temporary, JSON.stringify(exportBackup(db)), { mode: 0o600 });
  renameSync(temporary, prior);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM records; DELETE FROM settings; DELETE FROM sessions; DELETE FROM login_attempts;');
    const record = db.prepare('INSERT INTO records(id,kind,value) VALUES(?,?,?)');
    const setting = db.prepare('INSERT INTO settings(key,value) VALUES(?,?)');
    for (const row of snapshot.records) record.run(row.id, row.kind, JSON.stringify(row.value));
    for (const row of snapshot.settings) setting.run(row.key, row.value);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
export const previousBackup = directory => readFileSync(join(directory, 'anterior-a-restauracao.json'));
