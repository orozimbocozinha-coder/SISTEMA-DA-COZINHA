# Implantacao no Render

O servico Node/Express tambem serve o frontend estatico. O Vercel nao e necessario para executar o sistema.

## Web Service

- Repositorio: `https://github.com/orozimbocozinha-coder/SISTEMA-DA-COZINHA`
- Branch: `main`
- Root Directory: `APLICATIVO-COMIDAS-OROZIMBO/OROZIMBO-SOSTENA/OROZIMBO-SOSTENA/BACK-END`
- Build Command: `npm install`
- Start Command: `npm start`

## Variaveis de ambiente

Configure no painel do servico Render; nao grave valores secretos no Git:

- `DATABASE_URL`: URI PostgreSQL do projeto institucional Supabase.
- `JWT_SECRET`: segredo aleatorio forte.
- `JWT_EXPIRATION`: `8h`.
- `NODE_ENV`: `production`.

O Render fornece `PORT` automaticamente. Ao iniciar, o backend cria as tabelas da aplicacao. Verifique os logs do servico para confirmar a inicializacao.
