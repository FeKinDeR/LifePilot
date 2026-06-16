# LifePilot

Workspace do app LifePilot com bases web, mobile, Flutter e backend local.

- `web-react-vite/`: app web em React + Vite
- `mobile-react-native/`: app mobile em Expo + React Native
- `flutter/`: app em Flutter
- `backend/`: API local em Node.js + Express + SQLite

## Como usar

### Backend
```powershell
cd c:\Users\felip\Documents\GitHub\LifePilot\backend
npm install
npm run dev
```

A API roda em:
```text
http://127.0.0.1:3333
```

Login demo:
- usuario: `felipe`
- senha: `123456`

### Web
```powershell
cd c:\Users\felip\Documents\GitHub\LifePilot\web-react-vite
npm run dev
```

### Mobile
```powershell
cd c:\Users\felip\Documents\GitHub\LifePilot\mobile-react-native
npm run start
```

### Flutter
Se o Flutter estiver instalado, execute:
```powershell
cd c:\Users\felip\Documents\GitHub\LifePilot\flutter
flutter pub get
flutter run
```

## Observacoes

- O web app usa a API local quando o backend esta ativo.
- O mobile tambem ja chama a API local para login demo e tarefas.
- `web-react-vite/src/storage.ts` continua como fallback local.
- O backend salva dados em `backend/data/lifepilot.sqlite`.
- A autenticacao da API usa token simples retornado no login/cadastro.
- O proximo passo e levar a mesma API para o app mobile.
