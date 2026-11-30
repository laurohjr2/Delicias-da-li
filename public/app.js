const items = document.querySelector('#items');
const template = document.querySelector('#item-template');
if (items) {
  const updateButtons = () => {
    for (const button of items.querySelectorAll('.remove-item')) button.disabled = items.children.length === 1;
  };
  document.querySelector('#add-item').addEventListener('click', () => {
    if (items.children.length >= 50) return;
    const row = template.content.cloneNode(true);
    items.append(row);
    items.lastElementChild.querySelector('select').focus();
    updateButtons();
  });
  items.addEventListener('click', event => {
    if (event.target.matches('.remove-item') && items.children.length > 1) {
      event.target.closest('.item-row').remove();
      updateButtons();
    }
  });
  updateButtons();

  const customer = document.querySelector('[name=customerId]');
  const address = document.querySelector('[name=address]');
  const suggestions = document.querySelector('#address-list');
  const method = document.querySelector('[name=method]');
  function updateAddresses(fill) {
    const client = Array.from(document.querySelectorAll('[data-client]')).find(item => item.dataset.client === customer.value);
    const addresses = client ? JSON.parse(client.textContent) : [];
    suggestions.replaceChildren(...addresses.map(value => new Option(value, value)));
    if (fill && method.value === 'Entrega') address.value = addresses[0] || '';
  }
  function updateMethod() {
    address.disabled = method.value === 'Retirada';
    address.required = !address.disabled;
  }
  customer.addEventListener('change', () => updateAddresses(true));
  method.addEventListener('change', updateMethod);
  updateMethod();
  updateAddresses(false);
}

const file = document.querySelector('#logo-file');
if (file) {
  const data = document.querySelector('#logo-data');
  const preview = document.querySelector('.logo-preview');
  let pending;
  file.addEventListener('change', () => {
    pending?.abort();
    file.setCustomValidity('');
    const image = file.files[0];
    if (!image) return;
    if (!['image/png','image/jpeg','image/webp'].includes(image.type) || image.size > 500000) {
      file.setCustomValidity('Escolha uma imagem PNG, JPG ou WebP de até 500 KB.');
      file.reportValidity();
      return;
    }
    pending = new FileReader();
    file.setCustomValidity('Aguarde o carregamento da imagem.');
    pending.addEventListener('load', () => {
      const img = new Image();
      img.className = 'brand-logo';
      img.alt = 'Logo do Delícias da Li';
      img.src = pending.result;
      data.value = pending.result;
      preview.replaceChildren(img);
      file.setCustomValidity('');
    });
    pending.readAsDataURL(image);
  });
  document.querySelector('#remove-logo').addEventListener('click', () => {
    pending?.abort();
    data.value = '';
    file.value = '';
    file.setCustomValidity('');
    const initials = document.createElement('span');
    initials.className = 'brand-logo monogram';
    initials.textContent = 'Li';
    preview.replaceChildren(initials);
  });
}
document.querySelector('#print')?.addEventListener('click', () => window.print());

const payments = document.querySelector('#payments');
if (payments) {
  const paymentTemplate = document.querySelector('#payment-template');
  const addPayment = document.querySelector('#add-payment');
  const updateLimit = () => { addPayment.disabled = payments.children.length >= 50; };
  addPayment.addEventListener('click', () => {
    if (payments.children.length >= 50) return;
    payments.append(paymentTemplate.content.cloneNode(true));
    const date = payments.lastElementChild.querySelector('[name=paymentDate]');
    date.value = date.max;
    date.focus();
    updateLimit();
  });
  payments.addEventListener('click', event => {
    const button = event.target.closest('.remove-payment');
    if (!button) return;
    button.closest('.payment-row').remove();
    updateLimit();
    addPayment.focus();
  });
  updateLimit();
}

for (const form of document.querySelectorAll('form[data-confirm]')) {
  form.addEventListener('submit', event => {
    if (!window.confirm(form.dataset.confirm)) event.preventDefault();
  });
}

const themeToggle = document.querySelector('#theme-toggle');
if (themeToggle) {
  const root = document.documentElement;
  const label = document.querySelector('#theme-label');
  const update = () => {
    const dark = root.dataset.theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(dark));
    themeToggle.firstElementChild.textContent = dark ? '☀' : '☾';
    label.textContent = dark ? 'Modo claro' : 'Modo escuro';
  };
  themeToggle.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('delicias-theme', root.dataset.theme);
    } catch {
      // The selected theme remains active for the current page.
    }
    update();
  });
  update();
}
