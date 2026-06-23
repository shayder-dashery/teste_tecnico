const API = '/api/treinamentos';
let statusSelecionado = null;
let idSelecionado = null;
let ordenacao = {
    coluna: '',
    direcao: 'asc',
};
let paginaAtual = 1;
const itensPorPagina = 10;
let paginacaoAtual = {
    pagina: 1,
    limite: itensPorPagina,
    total: 0,
    totalPaginas: 1,
};

const BADGE = {
    'Total': 'badge-total',
    'Ausente': 'badge-ausente',
    'Pendente': 'badge-pendente',
    'Em andamento': 'badge-andamento',
    'Concluído': 'badge-concluido',
};

function formatarData(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
}

function formatarDataHora(valor) {
    if (!valor) return 'â€”';
    const [data, hora = ''] = String(valor).split(' ');
    const dataFormatada = formatarData(data);
    return hora ? `${dataFormatada} ${hora.slice(0, 5)}` : dataFormatada;
}

async function carregar() {
    const status = document.getElementById('filtro-status').value;

    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (ordenacao.coluna) {
        params.set('ordenarPor', ordenacao.coluna);
        params.set('direcao', ordenacao.direcao);
    }
    params.set('pagina', paginaAtual);
    params.set('limite', itensPorPagina);

    const [lista, contagem] = await Promise.all([
        fetch(`${API}?${params}`).then(r => r.json()),
        fetch(`${API}/contagem`).then(r => r.json()),
    ]);
    const rows = Array.isArray(lista) ? lista : lista.dados;
    paginacaoAtual = Array.isArray(lista)
        ? { pagina: 1, limite: rows.length || itensPorPagina, total: rows.length, totalPaginas: 1 }
        : lista.paginacao;

    if (!Array.isArray(lista) && paginaAtual > paginacaoAtual.totalPaginas) {
        paginaAtual = paginacaoAtual.totalPaginas;
        return carregar();
    }

    atualizarContadores(contagem);
    atualizarOrdenacao();
    renderTabela(rows);
    renderPaginacao();
}

function alterarFiltro() {
    paginaAtual = 1;
    carregar();
}

function ordenarTabela(coluna) {
    if (ordenacao.coluna === coluna) {
        ordenacao.direcao = ordenacao.direcao === 'asc' ? 'desc' : 'asc';
    } else {
        ordenacao = { coluna, direcao: 'asc' };
    }

    paginaAtual = 1;
    carregar();
}

function limparOrdenacao() {
    ordenacao = { coluna: '', direcao: 'asc' };
    paginaAtual = 1;
    carregar();
}

function atualizarOrdenacao() {
    document.querySelectorAll('.sort-btn').forEach(btn => {
        const ativo = btn.dataset.sort === ordenacao.coluna;
        btn.classList.toggle('active', ativo);
        btn.setAttribute('aria-sort', ativo ? ordenacao.direcao : 'none');
        btn.querySelector('span').textContent = ativo ? ordenacao.direcao.toUpperCase() : '';
    });

    const limpar = document.getElementById('limpar-ordenacao');
    if (limpar) limpar.disabled = !ordenacao.coluna;
}

function atualizarContadores(c) {
    document.getElementById('cnt-ausente').textContent = c['Ausente'] || 0;
    document.getElementById('cnt-pendente').textContent = c['Pendente'] || 0;
    document.getElementById('cnt-andamento').textContent = c['Em andamento'] || 0;
    document.getElementById('cnt-concluido').textContent = c['Concluído'] || 0;
    document.getElementById('cnt-total').textContent = Object.values(c).reduce((a, b) => a + b, 0);
}

function renderTabela(rows) {
    const tbody = document.getElementById('tabela-body');

    if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="6"><div class="empty">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
        </svg>
        <p>Nenhum treinamento encontrado.</p>
      </div></td></tr>`;
        return;
    }

    tbody.innerHTML = rows.map(t => `
      <tr>
        <td><strong>${esc(t.nome_candidato)}</strong></td>
        <td>${esc(t.nome_treinamento)}</td>
        <td><span class="badge ${BADGE[t.status]}">${esc(t.status)}</span></td>
        <td>${formatarData(t.data_prevista)}</td>
        <td>${formatarDataHora(t.criado_em)}</td>
        <td>
          <div class="actions">
            ${t.status !== 'Concluido'
            ? `<button class="btn btn-sm btn-concluir" onclick="concluirDireto(${t.id})">✓ Concluir</button>`
            : ''}
            <button class="btn btn-sm btn-status" onclick="abrirModalStatus(${t.id}, '${esc(t.nome_candidato)}', '${esc(t.nome_treinamento)}', '${t.status}')">Status</button>
            <button class="btn btn-sm btn-delete" onclick="deletar(${t.id})">✕</button>
          </div>
        </td>
      </tr>
    `).join('');
}

function renderPaginacao() {
    const info = document.getElementById('pagination-info');
    const pages = document.getElementById('pagination-pages');
    const anterior = document.getElementById('pagina-anterior');
    const proxima = document.getElementById('pagina-proxima');
    const { pagina, limite, total, totalPaginas } = paginacaoAtual;

    const inicio = total === 0 ? 0 : ((pagina - 1) * limite) + 1;
    const fim = Math.min(pagina * limite, total);

    info.textContent = total === 0
        ? 'Nenhum registro'
        : `Mostrando ${inicio}-${fim} de ${total}`;
    pages.textContent = `Pagina ${pagina} de ${totalPaginas}`;
    anterior.disabled = pagina <= 1;
    proxima.disabled = pagina >= totalPaginas;
}

function mudarPagina(direcao) {
    const novaPagina = paginaAtual + direcao;
    if (novaPagina < 1 || novaPagina > paginacaoAtual.totalPaginas) return;
    paginaAtual = novaPagina;
    carregar();
}

function esc(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Modal Novo
function abrirModalNovo() {
    ['field-candidato', 'field-treinamento', 'field-data'].forEach(id =>
        document.getElementById(id).classList.remove('invalid'));
    document.getElementById('inp-candidato').value = '';
    document.getElementById('inp-treinamento').value = '';
    document.getElementById('inp-data').value = '';
    document.getElementById('inp-status').value = 'Pendente';
    document.getElementById('modal-novo').classList.add('active');
}

async function salvar() {
    let valido = true;

    const campos = [
        { id: 'inp-candidato', field: 'field-candidato' },
        { id: 'inp-treinamento', field: 'field-treinamento' },
        { id: 'inp-data', field: 'field-data' },
    ];

    campos.forEach(({ id, field }) => {
        const val = document.getElementById(id).value.trim();
        const fieldEl = document.getElementById(field);
        if (!val) {
            fieldEl.classList.add('invalid');
            valido = false;
        } else {
            fieldEl.classList.remove('invalid');
        }
    });

    if (!valido) return;

    const body = {
        nome_candidato: document.getElementById('inp-candidato').value.trim(),
        nome_treinamento: document.getElementById('inp-treinamento').value.trim(),
        data_prevista: document.getElementById('inp-data').value,
        status: document.getElementById('inp-status').value,
    };

    const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });

    if (res.ok) {
        fecharModal('modal-novo');
        toast('Treinamento cadastrado!');
        paginaAtual = 1;
        carregar();
    } else {
        const err = await res.json();
        toast(err.erro || 'Erro ao salvar');
    }
}

// Modal Status
function abrirModalStatus(id, candidato, treinamento, statusAtual) {
    idSelecionado = id;
    statusSelecionado = statusAtual;
    document.getElementById('modal-status-nome').textContent = `${candidato} — ${treinamento}`;

    document.querySelectorAll('.status-option').forEach(el => {
        el.classList.toggle('selected', el.textContent.trim() === statusAtual);
    });

    document.getElementById('modal-status').classList.add('active');
}

function selecionarStatus(s) {
    statusSelecionado = s;
    document.querySelectorAll('.status-option').forEach(el => {
        el.classList.toggle('selected', el.textContent.trim() === s);
    });
}

async function confirmarStatus() {
    if (!statusSelecionado || !idSelecionado) return;

    const res = await fetch(`${API}/${idSelecionado}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: statusSelecionado }),
    });

    if (res.ok) {
        fecharModal('modal-status');
        toast('Status atualizado!');
        carregar();
    }
}

async function concluirDireto(id) {
    await fetch(`${API}/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Concluido' }),
    });
    toast('Treinamento concluído!');
    carregar();
}

async function deletar(id) {
    if (!confirm('Remover este treinamento?')) return;
    await fetch(`${API}/${id}`, { method: 'DELETE' });
    toast('Registro removido');
    carregar();
}

function fecharModal(id) {
    document.getElementById(id).classList.remove('active');
}

// Fechar ao clicar fora
document.querySelectorAll('.overlay').forEach(el => {
    el.addEventListener('click', e => {
        if (e.target === el) el.classList.remove('active');
    });
});

function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2500);
}

carregar();
