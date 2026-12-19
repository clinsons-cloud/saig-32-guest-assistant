// This is a public guest sign. No role, table number or session is required.
const ops = document.querySelector('.ops-header');
const desktop = matchMedia('(min-width: 880px) and (any-pointer: fine)');
const sign = new URL('guest-card.svg', import.meta.url).href;
const icon = path => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const qrIcon = icon('M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h4v4 M14 20h2 M21 13v.5');
const paperIcon = icon('M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z M17 11.5h1');
const tools = document.createElement('details');
tools.className = 'desk-tools';
tools.innerHTML = `<summary>${qrIcon}<span>${ops ? '员工工具' : 'Tools · 工具'}</span>${icon('M6 9l6 6 6-6')}</summary>
  <div class="desk-dropdown"><button type="button" aria-haspopup="dialog">
    ${qrIcon}<span><b>Guest QR code · 顾客扫码</b><small>Show or print · 展示或打印桌牌</small></span>
  </button></div>`;
const toggle = tools.querySelector('summary');
const action = tools.querySelector('button');

function mount() {
  if (ops) {
    ops.querySelector('#appearance').before(tools);
  } else if (desktop.matches && !location.pathname.endsWith('/guest/table')) {
    document.body.append(tools);
  } else {
    tools.open = false;
    tools.remove();
  }
}
mount();
if (!ops) desktop.addEventListener('change', mount);
// Close on an outside click or Tab. Focus can briefly be on the body when
// the customer-code button receives a pointer click.
function outside(e) {
  if (tools.open && !tools.contains(e.target)) tools.open = false;
}
document.addEventListener('pointerdown', outside);
document.addEventListener('focusin', outside);
tools.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.stopPropagation();
    tools.open = false;
    toggle.focus();
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    tools.open = true;
    action.focus();
  }
});

function card() {
  const plate = document.createElement('section');
  plate.className = 'desk-plate';
  plate.innerHTML = `<div class="desk-property">Bagong House</div>
    <div class="desk-place">巴公房子　·　武汉</div>
    <img alt="Guest QR code · 顾客扫码">
    <strong>Scan for guest services</strong>
    <span>扫码打开住客助手</span>`;
  return plate;
}

action.addEventListener('click', () => {
  tools.open = false;
  toggle.focus();
  const dialog = document.createElement('dialog');
  dialog.className = 'desk-dialog';
  dialog.setAttribute('aria-labelledby', 'desk-title');
  dialog.innerHTML = `<div class="desk-head">
    <h2 id="desk-title">Guest QR code · 顾客扫码</h2>
    <button type="button" class="desk-close" aria-label="Close · 关闭" autofocus>${icon('M6 6l12 12M18 6L6 18')}</button>
  </div>
  <div class="desk-body">
    <div class="desk-preview"></div>
    <div class="desk-options">
      <h3>Print table signs · 打印桌牌</h3>
      <label class="desk-seat">Table · 桌位
        <select>
          <option value="">通用 · 顾客自行选座</option>
          <option value="A08">A08 · 窗边</option>
          <option value="B03">B03 · 内厅</option>
        </select>
      </label>
      <p>选好桌位再打印。顾客扫码后，系统按区域匹配最近的当班服务员</p>
      <fieldset>
        <legend>A4 · 单面打印</legend>
        <label><input type="radio" name="desk-layout" value="four" checked>
          <span><b>4 cards · 四张桌卡</b><small>沿虚线裁开，放入桌面卡座</small></span></label>
        <label><input type="radio" name="desk-layout" value="tent">
          <span><b>1 tent · 一张对折立牌</b><small>图案朝外，沿中线对折后立放</small></span></label>
      </fieldset>
      <button type="button" class="desk-print" disabled>${paperIcon} Print · 打印</button>
      <p class="desk-hint" role="status">Loading · 正在生成二维码</p>
    </div>
  </div>`;
  const preview = card();
  const image = preview.querySelector('img');
  const print = dialog.querySelector('.desk-print');
  const status = dialog.querySelector('.desk-hint');
  dialog.querySelector('.desk-preview').append(preview);
  document.body.append(dialog);

  // Only this sheet goes to the printer. It contains no copy of the application.
  const sheet = document.createElement('div');
  sheet.className = 'desk-paper';
  sheet.setAttribute('aria-hidden','true');
  function layout() {
    const format = dialog.querySelector('input:checked').value;
    sheet.dataset.format = format;
    sheet.replaceChildren(...Array.from({length:format === 'tent' ? 2 : 4}, () => preview.cloneNode(true)));
  }
  const seat = dialog.querySelector('.desk-seat select');
  dialog.addEventListener('change', e => {
    if (e.target === seat) loadSign();
    else if (!print.disabled) layout();
  });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') e.stopPropagation();
  });
  dialog.querySelector('.desk-close').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('desk-printing');
    sheet.remove();
    dialog.remove();
    if (toggle.isConnected) toggle.focus({preventScroll:true});
  }, {once:true});
  dialog.showModal();
  function unavailable() {
    print.disabled = true;
    status.textContent = 'Code unavailable · 二维码加载失败，请关闭后重试';
  }
  let revision = 0;
  async function loadSign() {
    const attempt = ++revision;
    print.disabled = true;
    sheet.replaceChildren();
    status.textContent = 'Loading · 正在生成二维码';
    const table = seat.value;
    const next = new Image();
    next.src = table ? sign + '?seat=' + table : sign;
    try {
      await next.decode();
      if (attempt !== revision || !dialog.open) return;
      image.src = next.src;
      preview.querySelector('.desk-place').textContent = table ?
        '巴公房子　·　' + seat.selectedOptions[0].textContent : '巴公房子　·　武汉';
      layout();
      document.body.append(sheet);
      document.body.classList.add('desk-printing');
      print.disabled = false;
      status.textContent = table ? '扫码自动带入 ' + table + ' · 请核对桌位' : '通用码 · 顾客可在原页选座，无需再扫码';
    } catch { if (attempt === revision) unavailable(); }
  }
  loadSign();
  print.onclick = async () => {
    const attempt = revision;
    try {
      await Promise.all([...sheet.querySelectorAll('img')].map(img => img.decode()));
      if (attempt === revision && dialog.open && !print.disabled) window.print();
    } catch { if (attempt === revision) unavailable(); }
  };
});
