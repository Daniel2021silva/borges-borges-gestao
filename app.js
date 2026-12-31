/* BORGES & BORGES GESTÃO - app.js */
'use strict';

const KEY = 'borges_borges_gestao_v2';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateBR = v => v ? v.split('-').reverse().join('/') : '';
const today = () => new Date().toLocaleDateString('sv-SE');

let data = { projects: [], quotes: [], transactions: [], clients: [], suppliers: [], documents: [], contractors: [] };
let page = 'dashboard';
let blocked = false;
let chart = null;
let tab = 'lista';

try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.keys(data).forEach(k => { if (Array.isArray(saved[k])) data[k] = saved[k]; });
} catch (e) {
    blocked = true;
    alert('Não consegui ler os dados salvos. O salvamento foi bloqueado para não apagá-los.');
}

function save() {
    if (blocked) return alert('Salvamento bloqueado.');
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { alert('Não foi possível salvar.'); }
}

const PRICES = {
    eucalyptus: ['Casa de eucalipto', 950], noble: ['Casa de madeira nobre', 1450],
    masonry: ['Casa de alvenaria', 2900], woodframe: ['Casa em wood frame', 3900]
};
const STAGES = ['Planejamento e orçamento', 'Contrato e documentação', 'Fundação', 'Estrutura',
    'Paredes e fechamento', 'Cobertura e telhado', 'Instalações elétricas', 'Instalações hidráulicas',
    'Revestimentos e pisos', 'Esquadrias e acabamentos', 'Pintura', 'Vistoria e entrega'];
const QSTATUS = { draft: 'Rascunho', sent: 'Enviado', approved: 'Aprovado', rejected: 'Recusado', expired: 'Vencido' };
const TYPES = { income: 'Receita', expense: 'Despesa' };
const TSTATUS = { confirmed: 'Confirmado', pending: 'Pendente', cancelled: 'Cancelado' };
const PAYMENT = '10% na assinatura; 20% na entrega dos materiais; 30% na cobertura; 30% no piso; 10% na entrega das chaves.';

const list = a => Object.fromEntries(a.map(x => [x, x]));
const clients = () => Object.fromEntries(data.clients.map(c => [c.id, c.name]));
const projects = () => ({ '': 'Geral', ...Object.fromEntries(data.projects.map(p => [p.id, p.name])) });

/* campo: [nome, rótulo, tipo, opções ou valor inicial] */
const PAGES = {
    dashboard: { title: 'Visão geral' },
    obras: { title: 'Obras', key: 'projects',
        fields: () => [['name', 'Nome da obra'], ['client', 'Cliente'], ['location', 'Local'],
            ['stage', 'Etapa', 'select', list(STAGES)],
            ['status', 'Status', 'select', list(['Em andamento', 'Paralisada', 'Concluída', 'Cancelada'])],
            ['progress', 'Conclusão (%)', 'number', 0]],
        cols: { Obra: x => x.name, Cliente: x => x.client, Etapa: x => x.stage,
            Conclusão: x => `${x.progress || 0}%`, Status: x => x.status } },
    orcamentos: { title: 'Orçamentos', key: 'quotes',
        fields: () => [['title', 'Título'], ['clientId', 'Cliente', 'select', clients()],
            ['constructionType', 'Tipo de construção', 'select', Object.fromEntries(Object.entries(PRICES).map(([k, v]) => [k, v[0]]))],
            ['area', 'Área (m²)', 'number'], ['basePrice', 'Preço por m²', 'number', 950],
            ['margin', 'Margem sobre a venda (%)', 'number', 0],
            ['validUntil', 'Validade', 'date', today()], ['executionDays', 'Prazo (dias)', 'number'],
            ['status', 'Status', 'select', QSTATUS], ['paymentTerms', 'Pagamento', 'area', PAYMENT],
            ['description', 'Observações', 'area']],
        cols: { Número: x => x.number, Título: x => x.title, Cliente: x => clients()[x.clientId] || x.clientName,
            Status: x => QSTATUS[x.status], Valor: x => money(x.salePrice) } },
    financeiro: { title: 'Financeiro', key: 'transactions',
        fields: () => [['description', 'Descrição'], ['amount', 'Valor (R$)', 'number'], ['date', 'Data', 'date', today()],
            ['category', 'Categoria'], ['type', 'Tipo', 'select', TYPES], ['status', 'Situação', 'select', TSTATUS],
            ['projectId', 'Obra', 'select', projects()]],
        cols: { Data: x => dateBR(x.date), Descrição: x => x.description, Obra: x => projects()[x.projectId],
            Tipo: x => TYPES[x.type], Situação: x => TSTATUS[x.status], Valor: x => money(x.amount) } },
    clientes: { title: 'Clientes', key: 'clients',
        fields: () => [['name', 'Nome'], ['phone', 'Telefone'], ['email', 'E-mail'], ['notes', 'Observações', 'area']],
        cols: { Nome: x => x.name, Telefone: x => x.phone, 'E-mail': x => x.email } },
    fornecedores: { title: 'Fornecedores', key: 'suppliers',
        fields: () => [['name', 'Nome'], ['phone', 'Telefone'], ['category', 'Material / serviço'], ['notes', 'Observações', 'area']],
        cols: { Nome: x => x.name, Telefone: x => x.phone, Material: x => x.category } },
    empreiteiros: { title: 'Empreiteiros', key: 'contractors',
        fields: () => [['name', 'Nome completo'], ['whatsapp', 'WhatsApp (com DDD)', 'tel'], ['address', 'Endereço completo', 'area'],
            ['mei', 'É MEI?', 'select', { 'Sim': 'Sim', 'Não': 'Não' }], ['cnpj', 'CNPJ'], ['notes', 'Observação', 'area']],
        cols: { Nome: x => x.name, WhatsApp: x => x.whatsapp, Endereço: x => x.address, MEI: x => x.mei, CNPJ: x => x.cnpj, Conferência: x => x.checked } },
    documentos: { title: 'Documentos', key: 'documents',
        fields: () => [['name', 'Documento'], ['date', 'Data', 'date', today()],
            ['projectId', 'Obra', 'select', projects()], ['notes', 'Onde está / link', 'area']],
        cols: { Documento: x => x.name, Data: x => dateBR(x.date), Obra: x => projects()[x.projectId], Local: x => x.notes } },
    relatorios: { title: 'Relatórios' }
};

function totals() {
    const sum = t => data.transactions.filter(x => x.type === t && x.status !== 'cancelled')
        .reduce((s, x) => s + (Number(x.amount) || 0), 0);
    return { income: sum('income'), expense: sum('expense') };
}

function render() {
    const cfg = PAGES[page];
    const box = $('#page-content');
    $('#page-title').textContent = cfg.title;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    chart?.destroy();
    chart = null;

    if (!cfg.key) {
        const { income, expense } = totals();
        const cards = [['Receitas', money(income)], ['Despesas', money(expense)], ['Resultado', money(income - expense)],
            ['Obras', data.projects.length], ['Orçamentos', data.quotes.length], ['Clientes', data.clients.length]];
        box.innerHTML = `<div class="dashboard-metrics">${cards.map(([l, v]) =>
            `<div class="dash-metric"><span class="label">${l}</span><span class="value">${v}</span></div>`).join('')}</div>
            ${page === 'dashboard' ? '<div class="dash-panel"><h3>Receitas x despesas</h3><div class="chart-wrap"><canvas id="chart"></canvas></div></div>' : ''}`;
        if (page === 'dashboard' && window.Chart) {
            chart = new Chart($('#chart'), { type: 'bar',
                data: { labels: ['Receitas', 'Despesas'], datasets: [{ label: 'R$', data: [income, expense], backgroundColor: ['#31845d', '#d34b4b'] }] },
                options: { maintainAspectRatio: false } });
        }
        if (page === 'relatorios') box.insertAdjacentHTML('beforeend', `<div class="form-panel" style="margin-top:20px"><h3>Cópia de segurança</h3>
            <p>Salva todos os dados e contratos num arquivo. Guarde fora deste computador.</p>
            <button type="button" class="btn btn-primary" data-act="backup">Baixar backup</button>
            <div class="form-field"><label>Restaurar um backup</label><input type="file" id="restore" accept=".json"></div></div>`);
        return;
    }

    const tabs = page !== 'orcamentos' ? '' : `<div class="toolbar"><div class="toolbar-left">${[['lista', 'Orçamentos'], ['casa', 'Orçar casa']].map(([v, t]) =>
        `<button type="button" class="btn ${tab === v ? 'btn-primary' : 'btn-secondary'}" data-act="tab" data-id="${v}">${t}</button>`).join('')}</div></div>`;
    if (page === 'orcamentos' && tab === 'casa') { box.innerHTML = tabs + houseForm(); return calcHouse(); }
    const items = data[cfg.key];
    const btn = (act, id, text, cls) => `<button type="button" class="btn btn-sm ${cls}" data-act="${act}" data-id="${esc(id)}">${text}</button>`;
    box.innerHTML = tabs + `<div class="toolbar"><h2>${cfg.title}</h2>${btn('new', '', '＋ Novo', 'btn-primary')}</div>
        <div id="form"></div>
        ${items.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr>${Object.keys(cfg.cols).map(c => `<th>${c}</th>`).join('')}<th>Ações</th></tr></thead>
        <tbody>${items.map(x => `<tr>${Object.values(cfg.cols).map(f => `<td>${esc(f(x) || '—')}</td>`).join('')}
        <td><div class="table-actions">${x.message ? '' : btn('edit', x.id, 'Editar', 'btn-secondary')}
        ${page === 'clientes' ? btn('files', x.id, `Contratos (${x.contracts?.length || 0})`, 'btn-secondary') : ''}
        ${page === 'orcamentos' ? btn('print', x.id, 'Imprimir', 'btn-secondary') : ''}
        ${btn('del', x.id, 'Excluir', 'btn-danger')}</div></td></tr>`).join('')}</tbody></table></div>`
        : '<div class="empty-state">Nada cadastrado ainda. Clique em ＋ Novo.</div>'}`;
}

function extraRow(x = {}) {
    return `<div class="form-grid extra">
        <div class="form-field"><label>Serviço adicional</label><input data-x="description" value="${esc(x.description || x.label)}"></div>
        <div class="form-field"><label>Quantidade</label><input data-x="quantity" type="number" step="0.01" min="0" value="${esc(x.quantity)}"></div>
        <div class="form-field"><label>Preço unitário</label><input data-x="unitPrice" type="number" step="0.01" min="0" value="${esc(x.unitPrice)}"></div>
    </div>`;
}

function openForm(id) {
    const cfg = PAGES[page];
    if (page === 'orcamentos' && !data.clients.length) return alert('Cadastre um cliente primeiro.');
    const item = data[cfg.key].find(x => x.id === id) || {};
    const inputs = cfg.fields().map(([name, label, type = 'text', opt], i) => {
        const value = item[name] ?? (type === 'select' ? '' : opt ?? '');
        const control = type === 'select'
            ? `<select name="${name}">${Object.entries(opt).map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
            : type === 'area' ? `<textarea name="${name}">${esc(value)}</textarea>`
            : `<input name="${name}" type="${type}" ${type === 'number' ? 'step="0.01" min="0"' : ''} ${i === 0 ? 'required' : ''} value="${esc(value)}">`;
        return `<div class="form-field"><label>${label}</label>${control}</div>`;
    }).join('');
    const extras = page !== 'orcamentos' ? '' : `<div id="extras">${(item.items || []).map(extraRow).join('') || extraRow()}</div>
        <button type="button" class="btn btn-sm btn-secondary" data-act="extra">＋ Serviço</button>`;
    $('#form').innerHTML = `<form class="form-panel" data-id="${esc(item.id)}"><div class="form-grid">${inputs}</div>${extras}
        <div class="form-actions"><button type="button" class="btn btn-secondary" data-act="cancel">Cancelar</button>
        <button class="btn btn-primary">Salvar</button></div></form>`;
    $('#form').scrollIntoView();
}

function printQuote(q) {
    const w = window.open('', '_blank');
    if (!w) return alert('Permita pop-ups para imprimir.');
    if (q.message) {
        w.document.write(`<meta charset="UTF-8"><pre style="font:16px Arial;white-space:pre-wrap">${esc(q.message)}</pre>`);
        w.document.close();
        return w.print();
    }
    const c = data.clients.find(x => x.id === q.clientId) || {};
    w.document.write(`<meta charset="UTF-8"><title>${esc(q.number)}</title>
        <body style="font-family:Arial;max-width:800px;margin:30px auto">
        <h1>BORGES &amp; BORGES CONSTRUÇÕES</h1><h2>Orçamento ${esc(q.number)}</h2>
        <p>Cliente: ${esc(c.name || q.clientName)} ${esc(c.phone)}</p>
        <p><b>${esc(q.title)}</b> - ${esc(PRICES[q.constructionType]?.[0])}</p>
        <p>${esc(q.area)} m² x ${money(q.basePrice)}</p>
        ${(q.items || []).map(x => `<p>${esc(x.description || x.label)}: ${esc(x.quantity)} x ${money(x.unitPrice)}</p>`).join('')}
        <h2>Total: ${money(q.salePrice)}</h2>
        <p>Validade: ${dateBR(q.validUntil)} | Prazo: ${esc(q.executionDays)} dias</p>
        <p>Pagamento: ${esc(q.paymentTerms)}</p><p>${esc(q.description)}</p>`);
    w.document.close();
    w.print();
}

document.addEventListener('click', e => {
    const nav = e.target.closest('.nav-item, [data-action="logout"]');
    const menu = open => {
        $('#sidebar').classList.toggle('open', open);
        $('.sidebar-overlay').classList.toggle('active', open);
    };
    if (nav) { page = nav.dataset.page || 'dashboard'; menu(false); return render(); }
    if (e.target.closest('[data-toggle-sidebar]')) return menu(true);
    if (e.target.closest('.sidebar-overlay')) return menu(false);

    const b = e.target.closest('[data-act]');
    if (!b) return;
    const { act, id } = b.dataset;
    const key = PAGES[page].key;
    if (act === 'new' || act === 'edit') openForm(id);
    if (act === 'cancel') render();
    if (act === 'tab') { tab = id; render(); }
    if (act === 'copy') navigator.clipboard.writeText($('#msg').value).then(() => alert('Mensagem copiada.'), () => alert('Selecione o texto e copie.'));
    if (act === 'savehouse') saveHouse();
    if (act === 'extra') $('#extras').insertAdjacentHTML('beforeend', extraRow());
    if (act === 'print') printQuote(data.quotes.find(x => x.id === id));
    if (act === 'files') showContracts(id);
    if (act === 'open') openContract(id);
    if (act === 'delfile') removeContract(b.dataset.client, id);
    if (act === 'backup') backup();
    if (act === 'del' && data[key].find(x => x.id === id)?.contracts?.length) return alert('Este cliente tem contrato salvo. Exclua o contrato primeiro.');
    if (act === 'del' && confirm('Excluir este registro?')) {
        data[key] = data[key].filter(x => x.id !== id);
        save();
        render();
    }
});

document.addEventListener('change', e => {
    if (e.target.name === 'constructionType') e.target.form.elements.basePrice.value = PRICES[e.target.value][1];
});

document.addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    const key = PAGES[page].key;
    const values = Object.fromEntries(new FormData(form));
    if (page === 'orcamentos') {
        values.items = [...form.querySelectorAll('.extra')].map(row => Object.fromEntries(
            [...row.querySelectorAll('[data-x]')].map(i => [i.dataset.x, i.value])))
            .filter(x => Number(x.quantity) > 0);
        const margin = Number(values.margin) || 0;
        if (margin >= 100) return alert('A margem precisa ser menor que 100%.');
        const cost = (Number(values.area) || 0) * (Number(values.basePrice) || 0)
            + values.items.reduce((s, x) => s + x.quantity * (Number(x.unitPrice) || 0), 0);
        values.cost = cost;
        values.salePrice = cost / (1 - margin / 100);
    }
    const old = data[key].find(x => x.id === form.dataset.id);
    if (old) Object.assign(old, values);
    else {
        if (page === 'orcamentos') {
            const last = Math.max(0, ...data.quotes.map(q => Number(String(q.number).split('-')[2]) || 0));
            values.number = `ORC-${new Date().getFullYear()}-${String(last + 1).padStart(4, '0')}`;
        }
        data[key].push({ ...values, id: String(Date.now()), createdAt: new Date().toISOString() });
    }
    save();
    render();
});

/* ---------- ORÇAR CASA ---------- */
const WOODS = { eucalipto: ['Eucalipto', 950], cedrinho: ['Cedrinho', 1450], angelim: ['Angelim', 1450],
    ipe: ['Ipê roxo', 1450], jatoba: ['Jatobá', 1450], grapia: ['Grápia', 1450], itauba: ['Itaúba', 1450] };
const MASONRY = 2900;
const FLOORS = { assoalho: ['Assoalho', 0], ceramico: ['Piso cerâmico classe A', 60], porcelanato: ['Porcelanato', 140] };
const ROOFS = { fibro: ['Fibrocimento 5 mm', 0], colonial: ['Colonial', 0], esmaltada: ['Esmaltada', 0],
    sejatel: ['Sejatel Premium', 200], concreto: ['Concreto', 0], shingle: ['Shingle', 0] };
const LINING = { padrao: 'Não incluir / padrão', pinus: 'Pinus', cedrinho: 'Cedrinho', angelim: 'Angelim', drywall: 'Drywall', pvc: 'PVC' };

function houseForm() {
    const num = (id, label, value = '') => `<div class="form-field"><label>${label}</label><input id="${id}" data-c type="number" min="0" step="0.01" value="${value}"></div>`;
    const sel = (id, label, opts) => `<div class="form-field"><label>${label}</label><select id="${id}" data-c>${Object.entries(opts).map(([v, t]) =>
        `<option value="${v}">${Array.isArray(t) ? t[0] : t}</option>`).join('')}</select></div>`;
    return `<div class="form-panel"><div class="form-grid">
        <div class="form-field"><label>Cliente</label><input id="client"></div>
        ${sel('kind', 'Tipo de casa', { wood: 'Madeira', masonry: 'Alvenaria' })}
        ${sel('wood', 'Madeira', WOODS)}${num('width', 'Largura (m)')}${num('length', 'Comprimento (m)')}${num('area', 'Área construída (m²)')}
        ${sel('floors', 'Pavimentos', { 1: 'Térrea', 2: 'Sobrado (+30%)' })}${sel('floor', 'Piso', FLOORS)}
        ${sel('roof', 'Telhado', ROOFS)}${num('roofValue', 'Concreto / shingle (valor total R$)')}
        ${sel('wall', 'Duplagem', LINING)}${sel('ceiling', 'Forro', LINING)}
        ${num('outside', 'Abrigo / áreas externas (m²)')}${num('bath', 'Banheiro (m²)', 3)}
        ${num('masonryArea', 'Outras áreas em alvenaria (m²)')}${num('extra', 'Portas, janelas e outros (R$)')}
        </div><h2 id="total"></h2>
        <div class="form-field"><label>Mensagem para o cliente</label><textarea id="msg" rows="12"></textarea></div>
        <div class="form-actions"><button type="button" class="btn btn-secondary" data-act="copy">Copiar mensagem</button>
        <button type="button" class="btn btn-primary" data-act="savehouse">Salvar orçamento</button></div></div>`;
}

function calcHouse() {
    const v = id => $('#' + id).value;
    const n = id => Math.max(0, Number(v(id)) || 0);
    const wood = v('kind') === 'wood';
    $('#wood').disabled = !wood;
    $('#floor').disabled = !wood;
    const base = wood ? WOODS[v('wood')][1] : MASONRY;
    const area = n('area');
    const noble = [v('wall'), v('ceiling')].some(x => x === 'cedrinho' || x === 'angelim');
    const perM2 = base + (wood ? FLOORS[v('floor')][1] : 0) + ROOFS[v('roof')][1]
        + (noble ? 160 : v('wall') === 'pinus' ? 60 : 0);
    let total = area * perM2;
    if (v('floors') === '2') total *= 1.3;
    total += n('outside') * base / 2 + n('extra');
    if (['concreto', 'shingle'].includes(v('roof'))) total += n('roofValue');
    if (wood) total += (n('bath') > 3 ? n('bath') * MASONRY : 0) + n('masonryArea') * MASONRY;
    $('#total').textContent = area ? `Total: ${money(total)}` : 'Informe as medidas';
    $('#msg').value = [
        'BORGES & BORGES CONSTRUÇÕES', `Cliente: ${v('client')}`,
        `Casa ${wood ? 'em madeira: ' + WOODS[v('wood')][0] : 'de alvenaria'}${v('floors') === '2' ? ' (sobrado)' : ''}`,
        `Área: ${area} m²`, wood ? `Piso: ${FLOORS[v('floor')][0]}` : '', `Telhado: ${ROOFS[v('roof')][0]}`,
        v('wall') !== 'padrao' ? `Duplagem: ${LINING[v('wall')]}` : '',
        v('ceiling') !== 'padrao' ? `Forro: ${LINING[v('ceiling')]}` : '',
        n('outside') ? `Áreas externas: ${n('outside')} m²` : '',
        'Incluso: material, mão de obra, elétrica e hidráulica', `Valor: ${money(total)}`
    ].filter(Boolean).join('\n');
    return total;
}

function saveHouse() {
    const total = calcHouse();
    if (!Number($('#area').value)) return alert('Informe a área.');
    const last = Math.max(0, ...data.quotes.map(q => Number(String(q.number).split('-')[2]) || 0));
    data.quotes.push({ id: String(Date.now()), number: `ORC-${new Date().getFullYear()}-${String(last + 1).padStart(4, '0')}`,
        title: `Casa ${$('#area').value} m²`, clientName: $('#client').value, status: 'draft',
        salePrice: total, message: $('#msg').value, createdAt: new Date().toISOString() });
    save();
    tab = 'lista';
    render();
}

document.addEventListener('input', e => {
    if (!e.target.closest('.form-panel') || !$('#total')) return;
    if (e.target.id === 'width' || e.target.id === 'length') {
        const a = $('#width').value * $('#length').value;
        $('#area').value = a ? Number(a.toFixed(2)) : '';
    }
    calcHouse();
});

/* ---------- CONTRATOS E BACKUP ---------- */
const OK_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

function files(mode, run) {
    return new Promise((done, fail) => {
        const open = indexedDB.open('borges_contratos', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('files');
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
            const tx = open.result.transaction('files', mode);
            const request = run(tx.objectStore('files'));
            tx.oncomplete = () => { open.result.close(); done(request.result); };
            tx.onabort = () => fail(tx.error);
        };
    });
}

function showContracts(clientId) {
    const c = data.clients.find(x => x.id === clientId);
    $('#form').innerHTML = `<div class="form-panel"><h3>Contratos de ${esc(c.name)}</h3>
        ${(c.contracts || []).map(f => `<div class="document-item"><div class="document-info"><strong>${esc(f.name)}</strong></div>
            <button type="button" class="btn btn-sm btn-secondary" data-act="open" data-id="${esc(f.id)}">Abrir</button>
            <button type="button" class="btn btn-sm btn-danger" data-act="delfile" data-client="${esc(c.id)}" data-id="${esc(f.id)}">Excluir</button></div>`).join('')}
        <div class="form-field"><label>Anexar contrato (PDF ou foto)</label><input type="file" id="contract" data-client="${esc(c.id)}" accept=".pdf,.jpg,.jpeg,.png"></div></div>`;
}

async function addContract(input) {
    const file = input.files[0];
    if (!file || blocked) return;
    if (!OK_TYPES.includes(file.type)) return alert('Use PDF, JPG ou PNG.');
    const client = data.clients.find(x => x.id === input.dataset.client);
    const id = `${Date.now()}`;
    try { await files('readwrite', st => st.put(file, id)); }
    catch (e) { return alert('Não foi possível salvar o contrato.'); }
    (client.contracts ||= []).push({ id, name: file.name });
    save();
    render();
    showContracts(client.id);
}

async function openContract(id) {
    const tabWindow = window.open('', '_blank');
    const file = await files('readonly', st => st.get(id));
    if (!file || !tabWindow) return alert('Não foi possível abrir. Verifique o bloqueio de pop-ups.');
    tabWindow.location = URL.createObjectURL(file);
}

async function removeContract(clientId, id) {
    if (!confirm('Excluir este contrato?')) return;
    await files('readwrite', st => st.delete(id));
    const client = data.clients.find(x => x.id === clientId);
    client.contracts = client.contracts.filter(f => f.id !== id);
    save();
    render();
    showContracts(clientId);
}

async function backup() {
    const contracts = [];
    for (const f of data.clients.flatMap(c => c.contracts || [])) {
        const file = await files('readonly', st => st.get(f.id));
        if (!file) return alert(`Contrato não encontrado: ${f.name}. Backup cancelado.`);
        const url = await new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(file); });
        contracts.push({ id: f.id, url });
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ data, contracts })], { type: 'application/json' }));
    link.download = `backup-borges-${today()}.json`;
    link.click();
}

async function restore(file) {
    if (!file || !confirm('Restaurar vai SUBSTITUIR os dados atuais. Continuar?')) return;
    try {
        const saved = JSON.parse(await file.text());
        if (saved.data) saved.data.contractors ||= [];
        if (!Object.keys(data).every(k => Array.isArray(saved.data?.[k]))) throw new Error('arquivo inválido');
        for (const f of saved.contracts || []) {
            const blob = await (await fetch(f.url)).blob();
            if (OK_TYPES.includes(blob.type)) await files('readwrite', st => st.put(blob, f.id));
        }
        data = saved.data;
        blocked = false;
        save();
        render();
        alert('Backup restaurado.');
    } catch (e) {
        alert('Não foi possível restaurar este arquivo.');
    }
}

document.addEventListener('change', e => {
    if (e.target.id === 'contract') addContract(e.target);
    if (e.target.id === 'restore') restore(e.target.files[0]);
});

/* ---------- EMPREITEIROS: só CNPJ ativo ---------- */
const menuButton = document.createElement('button');
menuButton.type = 'button';
menuButton.className = 'nav-item';
menuButton.dataset.page = 'empreiteiros';
menuButton.innerHTML = '<span class="nav-icon">⚒</span><span>Empreiteiros</span>';
$('.nav-item[data-page="fornecedores"]')?.after(menuButton);

function validCNPJ(c) {
    if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
    const digit = size => {
        let sum = 0;
        for (let i = 0; i < size; i++) sum += (c.charCodeAt(i) - 48) * (((size - 1 - i) % 8) + 2);
        return sum % 11 < 2 ? 0 : 11 - (sum % 11);
    };
    return digit(12) === Number(c[12]) && digit(13) === Number(c[13]);
}

async function checkContractor(form) {
    const f = form.elements;
    const cnpj = f.cnpj.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!f.name.value.trim() || !f.whatsapp.value.trim() || !f.address.value.trim()) return alert('Preencha nome, WhatsApp e endereço.');
    if (!validCNPJ(cnpj)) return alert('CNPJ inválido. MEI também precisa informar o CNPJ.');
    if (data.contractors.some(x => x.id !== form.dataset.id && String(x.cnpj).toUpperCase().replace(/[^0-9A-Z]/g, '') === cnpj)) return alert('Este CNPJ já está cadastrado.');

    let company = null;
    try {
        const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
        if (response.ok) company = await response.json();
    } catch (e) { /* sem internet: confirma manualmente */ }

    let checked;
    if (company?.descricao_situacao_cadastral) {
        const status = company.descricao_situacao_cadastral.toUpperCase();
        if (status !== 'ATIVA') return alert(`Cadastro recusado. Situação do CNPJ: ${status}.`);
        checked = `Consulta automática ${dateBR(today())}`;
    } else {
        if (!confirm('Não consegui consultar o CNPJ. Você conferiu no site da Receita Federal que ele está ATIVO?')) return;
        checked = `Conferido à mão ${dateBR(today())}`;
    }
    f.cnpj.value = cnpj;
    if (!f.checked) form.insertAdjacentHTML('beforeend', '<input type="hidden" name="checked">');
    f.checked.value = checked;
    form.dataset.ok = '1';
    form.requestSubmit();
}

document.addEventListener('submit', e => {
    if (page !== 'empreiteiros' || e.target.dataset.ok) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    checkContractor(e.target);
}, true);

/* ---------- LOGIN (barreira simples, não protege os dados) ---------- */
const USERS = {
    'daniel.borges': ['Daniel', 'a28631145cf03c39403ae69661bb5f4ccdb4c35a5de2d8da22de60e736c8d44e'],
    'adriana.borges': ['Adriana', 'fdf062e26527cf9ec7eb0f30560b70be18936b1963c415f8729110df652d4a70']
};

const login = document.createElement('div');
login.style.cssText = 'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--green-900)';
login.innerHTML = `<form class="form-panel" style="width:100%;max-width:360px">
    <h2>BORGES &amp; BORGES</h2><p>Gestão Empresarial</p>
    <div class="form-field"><label>Usuário</label><input name="user" autocomplete="username" required></div>
    <div class="form-field"><label>Senha</label><input name="pass" type="password" autocomplete="current-password" required></div>
    <p class="text-danger" role="alert"></p>
    <button class="btn btn-primary btn-block">Entrar</button></form>`;
document.body.prepend(login);

login.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    e.stopPropagation();
    const form = e.target;
    const user = USERS[form.elements.user.value.trim().toLowerCase()];
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(form.elements.pass.value));
    const hash = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!user || user[1] !== hash) return form.querySelector('[role="alert"]').textContent = 'Usuário ou senha incorretos.';
    login.remove();
    $('#app-view').classList.remove('hidden');
    $('#user-email').textContent = user[0];
    render();
});

document.addEventListener('click', e => {
    if (e.target.closest('[data-action="logout"]')) location.reload();
});