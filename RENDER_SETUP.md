# Configuracao do Render

Use um Web Service no workspace institucional do Render e conecte o repositorio institucional `orozimbocozinha-coder/SISTEMA-DA-COZINHA`, branch `main`.

- Root Directory: `APLICATIVO-COMIDAS-OROZIMBO/OROZIMBO-SOSTENA/OROZIMBO-SOSTENA/BACK-END`
- Build Command: `npm install`
- Start Command: `npm start`

Cadastre `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRATION=8h` e `NODE_ENV=production` em Environment no painel Render. Nao configure `PORT` manualmente e nao comite senhas, URLs de conexao ou outros segredos.

O backend tambem serve o frontend, portanto Vercel e opcional. Depois do primeiro deploy, confirme nos logs que as tabelas foram inicializadas.
