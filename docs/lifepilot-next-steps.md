# LifePilot - proximos passos tecnicos

## 1. Persistencia

Estado atual:
- Web salva usuarios, tarefas e metas no `localStorage`.
- A leitura/escrita ja esta centralizada em `web-react-vite/src/storage.ts`.
- Funciona bem para demo local.

Proximo passo recomendado:
- Criar uma interface de API com as mesmas funcoes do `storage`.
- Depois trocar a implementacao local por chamadas HTTP sem reescrever as telas.

## 2. Backend

Estado atual:
- Backend criado em `backend/`.
- Node.js + Express.
- SQLite local via `sql.js`.
- Banco em `backend/data/lifepilot.sqlite`.

Rotas criadas:
- `POST /auth/login`
- `POST /auth/signup`
- `GET /tasks`
- `POST /tasks`
- `PUT /tasks/:id`
- `DELETE /tasks/:id`
- `GET /goals`
- `POST /goals`
- `PUT /goals/:id`
- `DELETE /goals/:id`

Proximo passo:
- Levar a mesma API para o app mobile.
- Manter `storage.ts` como fallback local.
- Evoluir token simples para JWT se o projeto precisar de autenticacao mais realista.

## 3. Mobile

Sequencia recomendada:
- Primeiro estabilizar a regra de negocio no web app.
- Depois levar o mesmo modelo de dados para React Native.
- Reaproveitar nomes de campos: `title`, `category`, `priority`, `dueDate`, `completed`.

## 4. Melhorias de produto

Prioridade alta:
- Criar tarefas com prazo.
- Editar tarefas.
- Criar e editar metas.
- Entrar como demo.
- Vincular tarefas a metas.
- Relatorio semanal.

Prioridade media:
- Grafico de conclusao.
- Backend Node.js + SQLite.

Prioridade baixa:
- Notificacoes.
- Temas personalizados.
- Importar JSON.
