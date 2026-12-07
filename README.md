# Barbearia Dom Diego: agendamento online

Site para o cliente agendar horário e painel para o barbeiro gerenciar a agenda.

## Como rodar

Requer **Node.js 22.13 ou mais novo** (usa o SQLite embutido no Node, sem banco externo).

```bash
npm install
cp .env.example .env   # e preencha (a senha do painel fica em ADMIN_PASSWORD)
npm start
```

- Site: http://localhost:3000
- Painel: http://localhost:3000/admin

Os dados ficam em `data/barbearia.db`. **Faça backup dessa pasta.**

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

Qualquer hospedagem que rode Node.js com disco persistente serve (VPS, Railway, Render com disco, Fly.io com volume). Precisa de:
- HTTPS (obrigatório para o link de assinatura da agenda funcionar no celular);
- `PUBLIC_URL` no `.env` com o endereço final do site;
- a pasta `data/` em disco persistente (ou defina `DATA_DIR`).
