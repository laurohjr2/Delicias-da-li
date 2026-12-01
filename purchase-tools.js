import { csvCell, isDate, searchKey, within } from './finance.js';

export const receiptTypes = ['application/pdf','image/png','image/jpeg','image/webp'];
export const receiptMaxBytes = 2 * 1024 * 1024;

export function receiptBytes(type, data) {
  if (!receiptTypes.includes(type) || typeof data !== 'string' || data.length > Math.ceil(receiptMaxBytes / 3) * 4
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return null;
  const bytes = Buffer.from(data,'base64');
  if (bytes.length > receiptMaxBytes || bytes.toString('base64') !== data) return null;
  if (type === 'application/pdf' && bytes.subarray(0,5).toString() === '%PDF-') return bytes;
  if (type === 'image/png' && bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a') return bytes;
  if (type === 'image/jpeg' && bytes.subarray(0,3).toString('hex') === 'ffd8ff') return bytes;
  if (type === 'image/webp' && bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP') return bytes;
  return null;
}

export function purchaseData(list, params) {
  const from = params.get('de');
  const to = params.get('ate');
  const supplier = searchKey(params.get('fornecedor'));
  const error = (from && !isDate(from)) || (to && !isDate(to)) || (from && to && from > to)
    ? 'Informe um período válido.' : '';
  const purchases = error ? [] : list('compras').filter(purchase => within(purchase.date,from,to)
      && (!supplier || searchKey(purchase.supplier).includes(supplier)))
    .sort((a,b) => b.date.localeCompare(a.date) || b.id - a.id);
  const notes = new Map();
  for (const note of list('notas_compra')) notes.set(note.purchaseId,(notes.get(note.purchaseId) || 0) + 1);
  return { purchases, notes, error, total:purchases.reduce((sum,purchase) => sum + purchase.total,0) };
}

export function purchaseCsv(data) {
  const reais = cents => (cents / 100).toFixed(2).replace('.',',');
  const rows = [['Data','Compra','Fornecedor','Itens','Total (R$)','Notas anexadas'],
    ...data.purchases.map(purchase => [purchase.date,purchase.id,purchase.supplier,
      purchase.items.map(item => `${item.quantity} ${item.unit} ${item.name} (R$ ${reais(item.amount)})`).join(' | '),
      reais(purchase.total),data.notes.get(purchase.id) || 0])];
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

export function purchasesByIngredient(list, month) {
  const totals = new Map();
  for (const purchase of list('compras').filter(purchase => purchase.date.startsWith(month + '-'))) {
    for (const item of purchase.items) {
      const total = totals.get(item.ingredientId) || { name:item.name, amount:0 };
      total.amount += item.amount;
      totals.set(item.ingredientId,total);
    }
  }
  const ordered = [...totals.values()].filter(item => item.amount > 0).sort((a,b) => b.amount - a.amount || a.name.localeCompare(b.name,'pt-BR'));
  const slices = ordered.slice(0,5);
  if (ordered.length > slices.length) slices.push({ name:'Outros insumos', amount:ordered.slice(5).reduce((sum,item) => sum + item.amount,0) });
  return slices;
}
