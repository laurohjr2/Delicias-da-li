import { orderFillings } from './finance.js';

export const statuses = ['Novo','Confirmado','Em produção','Pronto','Saiu para entrega','Concluído','Cancelado'];
export const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const brl = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents / 100);
export const fillingText = order => orderFillings(order).map(filling =>
  filling.name + (filling.amount ? ' (+' + brl(filling.amount) + ')' : '')).join(' · ');
export const decimal = cents => ((cents || 0) / 100).toFixed(2);
export const dateBR = date => date ? date.split('-').reverse().join('/') : 'Sem data';
export const option = (value, label, selected) => `<option value="${e(value)}"${String(selected ?? '') === String(value) ? ' selected' : ''}>${e(label)}</option>`;
export const input = (label, name, value = '', attrs = '') => `<label>${label}<input name="${name}" value="${e(value)}" ${attrs}></label>`;
export const money = (label, name, value) => input(label, name, decimal(value), 'inputmode="decimal"');
export const area = (label, name, value = '') => `<label class="wide">${label}<textarea name="${name}" rows="3">${e(value)}</textarea></label>`;
export const select = (label, name, options) => `<label>${label}<select name="${name}">${options}</select></label>`;
export const checkbox = (label, name, value) => `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${label}</label>`;
export const blank = (title, description) => `<div class="empty"><div class="empty-icon">▤</div><strong>${title}</strong><p>${description}</p></div>`;
export const badge = value => `<span class="badge" data-status="${e(value)}">${e(value)}</span>`;
export const maps = address => `<a class="action maps" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(address)}"><span aria-hidden="true">⌖</span> Google Maps</a>`;
export const whatsapp = phone => `<a class="action whatsapp" target="_blank" rel="noopener" href="https://wa.me/${e(phone)}"><span aria-hidden="true">☎</span> WhatsApp</a>`;
export const brand = logo => logo ? `<img class="brand-logo" alt="Delícias da Li" src="${e(logo)}">` : '<span class="brand-logo monogram">Li</span>';

export const options = (choices, selected, empty = 'Todos') =>
  option('', empty, selected) + choices.map(choice => option(choice, choice, selected)).join('');
export const editLink = (page, id) => `<a class="action" href="/${page}?editar=${id}"><span aria-hidden="true">✎</span> Editar</a>`;
