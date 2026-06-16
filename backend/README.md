# LifePilot Backend

API local do LifePilot usando Node.js, Express e SQLite via `sql.js`.

## Rodar

```powershell
cd c:\Users\felip\Documents\GitHub\LifePilot\backend
npm install
npm run dev
```

URL:

```text
http://127.0.0.1:3333
```

## Login demo

```json
{
  "username": "felipe",
  "password": "123456"
}
```

## Rotas

- `GET /health`
- `POST /auth/signup`
- `POST /auth/login`
- `GET /tasks`
- `POST /tasks`
- `PUT /tasks/:id`
- `DELETE /tasks/:id`
- `GET /goals`
- `POST /goals`
- `PUT /goals/:id`
- `DELETE /goals/:id`

As rotas de tarefas e metas precisam do token retornado no login/cadastro:

```text
Authorization: Bearer <token>
```

Durante a transicao, `x-user-id: 1` ainda funciona em desenvolvimento local.

## Banco

O arquivo SQLite fica em:

```text
backend/data/lifepilot.sqlite
```
