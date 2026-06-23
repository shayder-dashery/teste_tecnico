const express = require('express');
const router = express.Router();
const { getDb, persist } = require('./database');

const COLUNAS_ORDENACAO = {
  candidato: 'nome_candidato COLLATE NOCASE',
  treinamento: 'nome_treinamento COLLATE NOCASE',
  status: 'status COLLATE NOCASE',
  data: 'data_prevista',
  criado: 'criado_em',
};

const STATUS_VALIDOS = ['Ausente', 'Pendente', 'Em andamento', 'Concluído'];
const STATUS_ALIASES = {
  Concluido: 'Concluído',
};

function normalizarStatus(status) {
  const valor = String(status || '').trim();
  return STATUS_ALIASES[valor] || valor;
}

function statusEquivalentes(status) {
  const normalizado = normalizarStatus(status);
  const equivalentes = [normalizado];

  Object.entries(STATUS_ALIASES).forEach(([alias, canonico]) => {
    if (canonico === normalizado) equivalentes.push(alias);
  });

  return [...new Set(equivalentes)];
}

function inteiroPositivo(valor, padrao, maximo) {
  const numero = Number.parseInt(valor, 10);
  if (!Number.isFinite(numero) || numero < 1) return padrao;
  return maximo ? Math.min(numero, maximo) : numero;
}

// Listar com filtro, ordenaÃ§Ã£o e paginaÃ§Ã£o
router.get('/', async (req, res) => {
  const db = await getDb();
  const { status, ordenarPor, direcao, ordem, pagina, limite } = req.query;
  const paginaAtual = inteiroPositivo(pagina, 1);
  const limiteAtual = inteiroPositivo(limite, 10, 100);
  const offset = (paginaAtual - 1) * limiteAtual;

  let sql = 'SELECT * FROM treinamentos';
  let countSql = 'SELECT COUNT(*) as total FROM treinamentos';
  const params = [];

  const statusFiltro = normalizarStatus(status);
  if (statusFiltro && STATUS_VALIDOS.includes(statusFiltro)) {
    const statusParams = statusEquivalentes(statusFiltro);
    const placeholders = statusParams.map(() => '?').join(', ');
    const where = ` WHERE status IN (${placeholders})`;
    sql += where;
    countSql += where;
    params.push(...statusParams);
  }

  if (ordenarPor && COLUNAS_ORDENACAO[ordenarPor]) {
    const sentido = String(direcao).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    sql += ` ORDER BY ${COLUNAS_ORDENACAO[ordenarPor]} ${sentido}, id ${sentido}`;
  } else if (ordem === 'asc') {
    sql += ' ORDER BY data_prevista ASC, id ASC';
  } else if (ordem === 'desc') {
    sql += ' ORDER BY data_prevista DESC, id DESC';
  } else {
    sql += ' ORDER BY criado_em DESC';
  }

  const countStmt = db.prepare(countSql);
  countStmt.bind(params);
  countStmt.step();
  const total = countStmt.getAsObject().total || 0;
  countStmt.free();

  sql += ' LIMIT ? OFFSET ?';

  const stmt = db.prepare(sql);
  stmt.bind([...params, limiteAtual, offset]);

  const rows = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    row.status = normalizarStatus(row.status);
    rows.push(row);
  }
  stmt.free();

  res.json({
    dados: rows,
    paginacao: {
      pagina: paginaAtual,
      limite: limiteAtual,
      total,
      totalPaginas: Math.max(1, Math.ceil(total / limiteAtual)),
    },
  });
});

// Contador por status
router.get('/contagem', async (req, res) => {
  const db = await getDb();
  const stmt = db.prepare(`
    SELECT status, COUNT(*) as total
    FROM treinamentos
    GROUP BY status
  `);

  const contagem = { Ausente: 0, Pendente: 0, 'Em andamento': 0, Concluído: 0 };
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const statusNormalizado = normalizarStatus(row.status);
    contagem[statusNormalizado] = (contagem[statusNormalizado] || 0) + row.total;
  }
  stmt.free();

  res.json(contagem);
});

// Buscar por ID
router.get('/:id', async (req, res) => {
  const db = await getDb();
  const stmt = db.prepare('SELECT * FROM treinamentos WHERE id = ?');
  stmt.bind([req.params.id]);

  if (stmt.step()) {
    res.json(stmt.getAsObject());
  } else {
    res.status(404).json({ erro: 'Treinamento não encontrado' });
  }
  stmt.free();
});

// Cadastrar novo
router.post('/', async (req, res) => {
  const { nome_candidato, nome_treinamento, data_prevista, status } = req.body;

  if (!nome_candidato?.trim()) {
    return res.status(400).json({ erro: 'Nome do candidato é obrigatório' });
  }
  if (!nome_treinamento?.trim()) {
    return res.status(400).json({ erro: 'Nome do treinamento é obrigatório' });
  }
  if (!data_prevista) {
    return res.status(400).json({ erro: 'Data prevista é obrigatória' });
  }

  const statusNormalizado = normalizarStatus(status);
  const statusFinal = statusNormalizado && STATUS_VALIDOS.includes(statusNormalizado) ? statusNormalizado : 'Pendente';

  const db = await getDb();
  db.run(
    'INSERT INTO treinamentos (nome_candidato, nome_treinamento, data_prevista, status) VALUES (?, ?, ?, ?)',
    [nome_candidato.trim(), nome_treinamento.trim(), data_prevista, statusFinal]
  );
  persist();

  const stmt = db.prepare('SELECT * FROM treinamentos WHERE id = last_insert_rowid()');
  stmt.step();
  const novo = stmt.getAsObject();
  stmt.free();

  res.status(201).json(novo);
});

// Alterar status
router.patch('/:id/status', async (req, res) => {
  const { status } = req.body;

  const statusNormalizado = normalizarStatus(status);

  if (!STATUS_VALIDOS.includes(statusNormalizado)) {
    return res.status(400).json({ erro: `Status inválido. Use: ${STATUS_VALIDOS.join(', ')}` });
  }

  const db = await getDb();
  db.run('UPDATE treinamentos SET status = ? WHERE id = ?', [statusNormalizado, req.params.id]);

  const changes = db.getRowsModified();
  if (changes === 0) {
    return res.status(404).json({ erro: 'Treinamento não encontrado' });
  }

  persist();

  const stmt = db.prepare('SELECT * FROM treinamentos WHERE id = ?');
  stmt.bind([req.params.id]);
  stmt.step();
  const atualizado = stmt.getAsObject();
  stmt.free();

  res.json(atualizado);
});

// Deletar
router.delete('/:id', async (req, res) => {
  const db = await getDb();
  db.run('DELETE FROM treinamentos WHERE id = ?', [req.params.id]);

  const changes = db.getRowsModified();
  if (changes === 0) {
    return res.status(404).json({ erro: 'Treinamento não encontrado' });
  }

  persist();
  res.status(204).send();
});

module.exports = router;
