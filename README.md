# Controle de Treinamentos - HSE

Sistema para controle e acompanhamento de treinamentos de candidatos e colaboradores.

## Tecnologias

- **Backend:** Node.js + Express
- **Banco de dados:** SQLite via sql.js, persistido em arquivo `treinamentos.db`
- **Frontend:** HTML + CSS + JavaScript puro

## Como executar

### Pre-requisitos

- Node.js 18 ou superior

### Instalacao

```bash
npm install
```

### Iniciar o servidor

```bash
npm start
```

Acesse em: [http://localhost:3000](http://localhost:3000)

### Modo desenvolvimento

```bash
npm run dev
```

> Requer Node.js 18+. Usa `node --watch` nativo, sem dependencias extras.

---

## Funcionalidades

### Obrigatorias

- [x] Cadastro com nome do candidato, treinamento, data prevista e status
- [x] Listagem com todos os campos
- [x] Adicionar novo registro
- [x] Alterar status pelo botao "Concluir" direto na linha ou pelo modal de status

### Diferenciais implementados

- [x] Filtro por status
- [x] Ordenacao por candidato, treinamento, status, data prevista e data de criacao
- [x] Paginacao dos dados no banco de dados com `LIMIT` e `OFFSET`
- [x] Paginacao da tabela no frontend
- [x] Tabela com scroll horizontal e vertical no mobile
- [x] Interface organizada e responsiva
- [x] Validacao de dados no frontend e backend
- [x] Contador de treinamentos por status

---

## Endpoints da API

| Metodo | Rota | Descricao |
|--------|------|-----------|
| GET | `/api/treinamentos` | Lista treinamentos com filtro, ordenacao e paginacao |
| GET | `/api/treinamentos/contagem` | Retorna total por status |
| GET | `/api/treinamentos/:id` | Busca por ID |
| POST | `/api/treinamentos` | Cadastra novo treinamento |
| PATCH | `/api/treinamentos/:id/status` | Atualiza status |
| DELETE | `/api/treinamentos/:id` | Remove registro |

### Listagem com paginacao

A rota `GET /api/treinamentos` busca os registros no banco de dados de forma paginada. A API calcula o total com `COUNT(*)` e retorna apenas a pagina solicitada usando `LIMIT` e `OFFSET`.

Parametros aceitos:

| Parametro | Exemplo | Descricao |
|-----------|---------|-----------|
| `pagina` | `1` | Pagina atual. Padrao: `1` |
| `limite` | `10` | Quantidade de itens por pagina. Padrao: `10`, maximo: `100` |
| `status` | `Pendente` | Filtra por status |
| `ordenarPor` | `candidato` | Campo de ordenacao: `candidato`, `treinamento`, `status`, `data` ou `criado` |
| `direcao` | `asc` | Direcao da ordenacao: `asc` ou `desc` |
| `ordem` | `desc` | Compatibilidade para ordenacao por `data_prevista`: `asc` ou `desc` |

Exemplo:

```bash
curl "http://localhost:3000/api/treinamentos?pagina=1&limite=10&status=Pendente&ordenarPor=data&direcao=asc"
```

Resposta:

```json
{
  "dados": [
    {
      "id": 1,
      "nome_candidato": "Joao Silva",
      "nome_treinamento": "NR-35 Trabalho em Altura",
      "data_prevista": "2025-07-15",
      "status": "Pendente",
      "criado_em": "2025-06-20 14:30:00"
    }
  ],
  "paginacao": {
    "pagina": 1,
    "limite": 10,
    "total": 25,
    "totalPaginas": 3
  }
}
```

No frontend, a tabela renderiza apenas os registros retornados em `dados` e usa o objeto `paginacao` para exibir o resumo e os botoes de navegacao entre paginas.

### Exemplo de cadastro

```bash
curl -X POST http://localhost:3000/api/treinamentos \
  -H "Content-Type: application/json" \
  -d '{
    "nome_candidato": "Joao Silva",
    "nome_treinamento": "NR-35 Trabalho em Altura",
    "data_prevista": "2025-07-15",
    "status": "Pendente"
  }'
```

### Status validos

- `Ausente`
- `Pendente`
- `Em andamento`
- `Concluido` ou `Concluído`

O sistema normaliza `Concluido` para `Concluído` para manter compatibilidade com registros antigos.
