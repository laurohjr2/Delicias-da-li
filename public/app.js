const items = document.querySelector('#items');
const template = document.querySelector('#item-template');
if (items) {
  const form = items.closest('form');
  const total = document.querySelector('#order-total');
  const fillingItems = document.querySelector('#filling-items');
  const reais = new Intl.NumberFormat('pt-BR',{ style:'currency', currency:'BRL' });
  function refreshPrice() {
    if (!total) return;
    const cents = value => Math.round(Number(value.trim().replace(',','.')) * 100) || 0;
    const amount = name => cents(form.elements[name].value);
    const subtotal = [...items.querySelectorAll('.item-row')].reduce((sum,row) => {
      const price = Number(row.querySelector('select').selectedOptions[0]?.dataset.price) || 0;
      const quantity = Number(row.querySelector('input').value) || 0;
      return sum + price * quantity;
    },0);
    const fee = form.elements.method.value === 'Entrega' ? amount('fee') : 0;
    const fillingTotal = [...(fillingItems?.querySelectorAll('[name=fillingAmount]') || [])]
      .reduce((sum,input) => sum + cents(input.value),0);
    total.value = reais.format((subtotal + fee + fillingTotal + amount('extra') - amount('discount')) / 100);
  }
  const updateButtons = () => {
    for (const button of items.querySelectorAll('.remove-item')) button.disabled = items.children.length === 1;
  };
  document.querySelector('#add-item').addEventListener('click', () => {
    if (items.children.length >= 50) return;
    const row = template.content.cloneNode(true);
    items.append(row);
    items.lastElementChild.querySelector('select').focus();
    updateButtons();
    refreshPrice();
  });
  items.addEventListener('click', event => {
    if (event.target.matches('.remove-item') && items.children.length > 1) {
      event.target.closest('.item-row').remove();
      updateButtons();
      refreshPrice();
    }
  });
  updateButtons();

  if (fillingItems) {
    const addFilling = document.querySelector('#add-filling');
    const fillingTemplate = document.querySelector('#filling-template');
    const updateFillings = () => {
      addFilling.disabled = fillingItems.children.length >= 30;
      refreshPrice();
    };
    addFilling.addEventListener('click', () => {
      fillingItems.append(fillingTemplate.content.cloneNode(true));
      fillingItems.lastElementChild.querySelector('input').focus();
      updateFillings();
    });
    fillingItems.addEventListener('click', event => {
      const remove = event.target.closest('[data-remove-filling]');
      if (!remove) return;
      remove.closest('.filling-row').remove();
      addFilling.focus();
      updateFillings();
    });
    updateFillings();
  }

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
  form.addEventListener('input', refreshPrice);
  form.addEventListener('change', refreshPrice);
  refreshPrice();
}

const recipeRows = document.querySelector('#recipe-items');
if (recipeRows) {
  const addRecipe = document.querySelector('#add-recipe');
  const recipeTemplate = document.querySelector('#recipe-template');
  const refreshLimit = () => { addRecipe.disabled = recipeRows.children.length >= 60; };
  addRecipe.addEventListener('click', () => {
    recipeRows.append(recipeTemplate.content.cloneNode(true));
    recipeRows.lastElementChild.querySelector('select').focus();
    refreshLimit();
  });
  recipeRows.addEventListener('click', event => {
    const remove = event.target.closest('[data-remove-recipe]');
    if (!remove) return;
    remove.closest('.item-row').remove();
    refreshLimit();
    addRecipe.focus();
  });
  refreshLimit();
}

for (const picker of document.querySelectorAll('[data-image-picker]')) {
  const file = picker.querySelector('input[type=file]');
  const data = picker.querySelector('input[type=hidden]');
  const preview = picker.querySelector('[data-image-preview]');
  const remove = picker.querySelector('[data-image-remove]');
  let pending;
  remove.disabled = !data.value;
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
    const reader = new FileReader();
    pending = reader;
    file.setCustomValidity('Aguarde o carregamento da imagem.');
    reader.addEventListener('load', () => {
      const img = new Image();
      img.className = picker.dataset.imageClass;
      img.alt = picker.dataset.imageLabel;
      img.src = reader.result;
      data.value = reader.result;
      preview.replaceChildren(img);
      remove.disabled = false;
      file.setCustomValidity('');
    });
    reader.addEventListener('error', () => {
      file.setCustomValidity('Não foi possível ler a imagem. Selecione o arquivo novamente.');
      file.reportValidity();
    });
    reader.readAsDataURL(image);
  });
  remove.addEventListener('click', () => {
    pending?.abort();
    data.value = '';
    file.value = '';
    file.setCustomValidity('');
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = picker.dataset.imageEmpty;
    preview.replaceChildren(empty);
    remove.disabled = true;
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

const restore = document.querySelector('#backup-restore');
if (restore) {
  restore.addEventListener('submit', async event => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    const result = document.querySelector('#backup-result');
    const button = restore.querySelector('button[type=submit]');
    const file = restore.elements.arquivo.files[0];
    if (file.size > 63 * 1024 * 1024) {
      result.textContent = 'Escolha um backup de até 63 MB.';
      return;
    }
    button.disabled = true;
    result.textContent = 'Validando o arquivo e restaurando os dados…';
    try {
      const backup = JSON.parse(await file.text());
      const response = await fetch('/backup', {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ password:restore.elements.password.value, backup })
      });
      const payload = await response.json();
      result.textContent = payload.message;
      if (response.ok) location.assign('/login?backup=1');
    } catch {
      result.textContent = 'Não foi possível ler o backup ou concluir a restauração.';
    } finally {
      button.disabled = false;
    }
  });
}

const agendaCount = document.querySelector('#agenda-count');
if (agendaCount) {
  const toggle = document.querySelector('#notify-toggle');
  const state = document.querySelector('#notify-state');
  const supported = 'Notification' in window && window.isSecureContext;
  const preference = 'delicias-agenda-alerts';
  const lastNotice = 'delicias-agenda-notice';
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key,value); } catch { /* Storage can be disabled. */ } };
  let enabled = read(preference) === '1';
  let latest = read(lastNotice);
  let checking = false;
  const renderToggle = () => {
    if (!toggle) return;
    toggle.disabled = !supported;
    toggle.textContent = enabled ? 'Desativar alertas' : 'Ativar alertas';
    state.textContent = !supported ? 'Este navegador só oferece os avisos na agenda.'
      : Notification.permission === 'denied' ? 'Permita notificações nas configurações do navegador.'
      : 'Os avisos funcionam enquanto o sistema estiver aberto.';
  };
  async function refresh() {
    if (checking) return;
    checking = true;
    try {
      const response = await fetch('/alertas', { headers:{ Accept:'application/json' } });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
      const summary = await response.json();
      agendaCount.textContent = summary.scheduled;
      agendaCount.hidden = !summary.scheduled;
      if (!enabled || !supported || Notification.permission !== 'granted') return;
      const previous = (read(lastNotice) || latest || '').split('|');
      const key = [summary.today,summary.scheduled,summary.overdue].join('|');
      if (summary.scheduled || summary.overdue) {
        const newDay = previous[0] !== summary.today;
        if (newDay || summary.scheduled > Number(previous[1]) || summary.overdue > Number(previous[2])) {
          const notification = new Notification('Agenda · Delícias da Li', {
            body:`${summary.scheduled} pedido(s) de hoje em aberto · ${summary.overdue} atrasado(s).`,
            tag:'delicias-agenda'
          });
          notification.onclick = () => { window.focus(); location.assign('/agenda'); };
        }
      }
      latest = key;
      save(lastNotice,key);
    } catch {
      // The next poll retries if the local server is temporarily unavailable.
    } finally {
      checking = false;
    }
  }
  toggle?.addEventListener('click', async () => {
    if (enabled) enabled = false;
    else enabled = (await Notification.requestPermission()) === 'granted';
    save(preference,enabled ? '1' : '0');
    renderToggle();
    refresh();
  });
  renderToggle();
  refresh();
  window.setInterval(refresh, 60000);
  window.addEventListener('focus', refresh);
}

const orderPrintForm = document.querySelector('#order-print-select');
if (orderPrintForm) {
  const all = document.querySelector('#select-all-orders');
  const orders = [...document.querySelectorAll('input[form=order-print-select][name=pedido]')];
  const print = orderPrintForm.querySelector('button');
  const refresh = () => {
    const checked = orders.filter(order => order.checked).length;
    all.checked = checked === orders.length;
    all.indeterminate = checked > 0 && checked < orders.length;
    print.disabled = !checked;
  };
  all.addEventListener('change', () => {
    for (const order of orders) order.checked = all.checked;
    refresh();
  });
  for (const order of orders) order.addEventListener('change',refresh);
  window.addEventListener('pageshow',refresh);
  refresh();
}

const purchaseItems = document.querySelector('#purchase-items');
if (purchaseItems) {
  const add = document.querySelector('#add-purchase');
  const template = document.querySelector('#purchase-template');
  const total = document.querySelector('#purchase-total');
  const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  function refreshPurchase() {
    const rows = [...purchaseItems.children];
    add.disabled = rows.length >= 60;
    for (const row of rows) row.querySelector('[data-remove-purchase]').disabled = rows.length === 1;
    const cents = rows.reduce((sum,row) => sum + (Math.round(Number(row.querySelector('[name=amount]').value.replace(',','.')) * 100) || 0),0);
    total.value = money.format(cents / 100);
  }
  add.addEventListener('click',() => {
    purchaseItems.append(template.content.cloneNode(true));
    purchaseItems.lastElementChild.querySelector('select').focus();
    refreshPurchase();
  });
  purchaseItems.addEventListener('click',event => {
    const remove = event.target.closest('[data-remove-purchase]');
    if (!remove) return;
    remove.closest('.purchase-row').remove();
    add.focus();
    refreshPurchase();
  });
  purchaseItems.addEventListener('input',refreshPurchase);
  refreshPurchase();
}

const noteFile = document.querySelector('#purchase-note-file');
if (noteFile) {
  const form = noteFile.form;
  const types = { pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp' };
  let reader;
  noteFile.addEventListener('change',() => {
    reader?.abort();
    form.elements.fileData.value = '';
    noteFile.setCustomValidity('');
    const file = noteFile.files[0];
    if (!file) return;
    const type = types[file.name.split('.').pop().toLowerCase()];
    if (!type || file.size > 2 * 1024 * 1024) {
      noteFile.setCustomValidity('Escolha PDF, PNG, JPG ou WebP de até 2 MB.');
      noteFile.reportValidity();
      return;
    }
    const pending = new FileReader();
    reader = pending;
    noteFile.setCustomValidity('Aguarde a leitura da nota.');
    pending.addEventListener('load',() => {
      form.elements.fileName.value = file.name;
      form.elements.fileType.value = type;
      form.elements.fileData.value = String(pending.result).split(',')[1];
      noteFile.setCustomValidity('');
    });
    pending.addEventListener('error',() => noteFile.setCustomValidity('Selecione o arquivo novamente.'));
    pending.readAsDataURL(file);
  });
}

const pie = document.querySelector('#purchase-pie-chart');
if (pie) {
  const entries = [...document.querySelectorAll('.purchase-pie-legend [data-amount]')];
  const total = entries.reduce((sum,entry) => sum + Number(entry.dataset.amount),0);
  const context = pie.getContext('2d');
  let angle = -Math.PI / 2;
  if (context && total > 0) {
    const center = pie.width / 2;
    for (const entry of entries) {
      const nextAngle = angle + 2 * Math.PI * Number(entry.dataset.amount) / total;
      context.beginPath();
      context.moveTo(center,center);
      context.arc(center,center,center - 2,angle,nextAngle);
      context.closePath();
      context.fillStyle = entry.dataset.color;
      context.fill();
      entry.style.setProperty('--pie-color',entry.dataset.color);
      angle = nextAngle;
    }
  }
}

const passwordToggle = document.querySelector('#toggle-password');
if (passwordToggle) {
  const passwordInput = document.querySelector('#login-password');
  passwordToggle.hidden = false;
  passwordToggle.addEventListener('click', () => {
    const visible = passwordInput.type === 'password';
    passwordInput.type = visible ? 'text' : 'password';
    passwordToggle.textContent = visible ? 'Ocultar' : 'Mostrar';
    passwordToggle.setAttribute('aria-label',visible ? 'Ocultar senha' : 'Mostrar senha');
    passwordToggle.setAttribute('aria-pressed',String(visible));
  });
  passwordToggle.setAttribute('aria-label','Mostrar senha');
}

const menuToggle = document.querySelector('#mobile-menu-toggle');
if (menuToggle) {
  const navigation = document.querySelector('#main-navigation');
  const narrow = matchMedia('(max-width: 760px)');
  let open = false;
  const refreshMenu = () => {
    menuToggle.hidden = !narrow.matches;
    navigation.hidden = narrow.matches && !open;
    menuToggle.setAttribute('aria-expanded',String(open));
    menuToggle.textContent = open ? 'Fechar menu' : 'Menu';
  };
  menuToggle.addEventListener('click', () => {
    open = !open;
    refreshMenu();
  });
  navigation.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !narrow.matches || !open) return;
    open = false;
    refreshMenu();
    menuToggle.focus();
  });
  narrow.addEventListener('change', () => {
    open = false;
    refreshMenu();
  });
  refreshMenu();
}
