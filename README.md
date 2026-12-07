# Barbearia Dom Diego: agendamento online

Site para o cliente agendar horário e painel para o barbeiro gerenciar a agenda.

## Como rodar

Requer **Node.js 22 ou mais novo** e um banco **PostgreSQL** (usamos o Supabase, plano grátis).

```bash
npm install
cp .env.example .env   # preencha DATABASE_URL e ADMIN_PASSWORD
npm start
```

- Site: http://localhost:3000
- Painel: http://localhost:3000/admin

### Banco de dados (Supabase)

1. Crie um projeto em https://supabase.com.
2. Em **Project Settings › Database › Connection string**, copie a versão **Transaction pooler** (porta 6543) e troque `[YOUR-PASSWORD]` pela senha do banco.
3. Coloque em `DATABASE_URL` no `.env` e nas variáveis da Vercel.

As tabelas e os serviços iniciais são criados sozinhos na primeira conexão (a estrutura está em [lib/schema.js](lib/schema.js)). Todas as tabelas ficam com RLS ligado e sem regras, então a API pública do Supabase não enxerga os dados dos clientes; só o servidor do site acessa.

O Supabase faz backup diário no plano grátis. No plano grátis, um projeto sem nenhum acesso por 7 dias é pausado; reative no painel do Supabase.

## Regras da agenda

Ficam em [config.js](config.js):

| Regra | Valor |
|---|---|
| Dias | terça a domingo |
| Horário | 08:00 às 18:00 |
| Duração do atendimento | 40 min (15 horários por dia: 08:00, 08:40, 09:20 ... 17:20) |
| Antecedência mínima | 2 horas |
| Até quantos dias à frente | 60 |

O cliente só vê horários livres. Um índice no banco impede dois agendamentos no mesmo horário, mesmo que duas pessoas cliquem ao mesmo tempo.

## Painel (/admin)

- **Agenda do dia:** todos os horários com cliente, serviço, telefone (link do WhatsApp) e e-mail. Por ali você altera, cancela, marca um cliente manualmente ou bloqueia um horário.
- **Agendamentos:** lista com busca por nome, telefone, e-mail ou serviço.
- **Fechar agenda:** fecha um ou vários dias inteiros, ou só alguns horários (doença, médico, viagem...). Se já houver clientes marcados no período, o painel lista cada um para você remarcar ou cancelar.
- **Serviços:** nome, descrição, preço e ativar/desativar.
- **Minha agenda no celular:** link para assinar a agenda.

## Agenda do celular

**Cliente:** depois de agendar, aparecem os botões *Google Agenda* (Android) e *.ics* (iPhone/Outlook). Com e-mail configurado, ele também recebe a confirmação com convite. Se você alterar ou cancelar, o convite atualiza a agenda dele sozinho.

**Você (dono):** escolha uma das opções (as duas juntas mostram o horário em dobro):
1. **Assinar a agenda** (melhor no iPhone): copie o link na aba "Minha agenda no celular". Atualiza a cada ~15 min no iPhone. No Google Agenda a atualização é lenta (algumas vezes por dia).
2. **Convite por e-mail** (melhor no Android/Gmail): preencha `OWNER_EMAIL` e o SMTP no `.env`. Cada agendamento, alteração ou cancelamento chega na hora no Google Agenda. Se usar só a opção 1, coloque `OWNER_CALENDAR_INVITES=false`.

### Configurar e-mail com Gmail
1. Ative a verificação em 2 etapas na conta Google.
2. Crie uma senha de app em https://myaccount.google.com/apppasswords
3. No `.env`: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=seu@gmail.com`, `SMTP_PASS=<senha de app>`.

## Publicar na internet

O site está preparado para a **Vercel** (o banco fica no Supabase). Em **Settings › Environment Variables** da Vercel, cadastre:

- `DATABASE_URL` (obrigatório), a connection string do Supabase;
- `ADMIN_PASSWORD` (obrigatório), a senha do painel;
- `SESSION_SECRET` (recomendado), um texto aleatório longo, para o login do painel não cair;
- `PUBLIC_URL` é **opcional** na Vercel: sem ela, o site descobre o próprio endereço. Se for usar, desmarque **Sensitive** (a Vercel recusa variáveis `PUBLIC_*` marcadas como secretas);
- opcionais: `SHOP_ADDRESS`, `SHOP_PHONE`, `SHOP_WHATSAPP`, SMTP e `OWNER_EMAIL`.

Depois de mudar variáveis, faça um novo deploy (Deployments › ⋯ › Redeploy). Também funciona em qualquer hospedagem Node.js comum (Railway, Render, VPS) com as mesmas variáveis.
