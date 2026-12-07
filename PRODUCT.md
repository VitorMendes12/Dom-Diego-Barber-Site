# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Clientes da Barbearia Dom Diego que querem marcar corte ou barba pelo celular. Público confirmado: jovens (cortes modernos) e clientes de todas as idades, inclusive crianças acompanhadas dos pais. A maioria acessa pelo celular, muitas vezes direto de um link no WhatsApp ou Instagram.

Segundo público: o dono/barbeiro, que usa o painel (/admin) para ver a agenda do dia, remarcar, cancelar e fechar horários.

## Product Purpose

Deixar o cliente marcar um horário livre em menos de um minuto, sem ligar nem mandar mensagem, e colocar o horário direto na agenda do celular dele. Sucesso: o cliente chega no horário marcado e é atendido; o dono vê tudo na própria agenda.

## Positioning

Só com hora marcada: o cliente chega no horário e é atendido, sem fila e sem espera. É o diferencial confirmado pelo dono.

## Operating Context

- Funciona de terça a domingo, das 08h às 18h. Fechado às segundas.
- Cada atendimento dura em média 40 minutos; a agenda é dividida em horários de 40 min (08:00 a 17:20).
- O cliente só agenda com pelo menos 2h de antecedência e até 60 dias à frente.
- O dono pode fechar a agenda (dias ou horários) por doença ou outro motivo.

## Capabilities and Constraints

- Site público: lista de serviços, agendamento em 4 passos (serviço, dia, horário, dados), confirmação com botões para Google Agenda e .ics.
- Painel admin: agenda do dia, lista de agendamentos, fechar agenda, serviços (nome, descrição, preço, ativar, excluir), link de assinatura da agenda.
- Serviços e preços são editados pelo dono no painel; preços podem estar em branco.
- Endereço, telefone e WhatsApp vêm do `.env` e podem estar vazios.
- Stack existente: Node.js + Express + SQLite, HTML/CSS/JS estático sem framework.

## Brand Commitments

- Nome: Barbearia Dom Diego.
- Direção pedida pelo dono: elegante e natural, cores predominantes branco e preto. Deve evitar aparência de site gerado por IA.

## Evidence on Hand

- Fotos reais de cortes (originais em `img/`, versões web em `public/img/corte-1..3.jpg`): três clientes jovens de perfil, capas preto e branco. Resolução baixa (~550px de largura): servem para galeria e meia tela, não para fundo em tela cheia. Ainda não há foto do salão por dentro (`public/img/vitrine.jpg` quando existir). Não usar fotos de banco de imagem.
- Logo oficial (`img/logo.png`, versão web `public/img/logo.png`): poste de barbeiro, "Barbearia Dom Diego", "Since 2019". Fundo transparente, tinta preta.
- Fundada em 2019 (confirmado pela logo).
- Não há depoimentos, prêmios, nome do barbeiro confirmado ou número de clientes. Não inventar.

## Product Principles

1. Marcar horário é a ação principal: tudo na página leva a ela, e ela funciona perfeitamente no celular.
2. Falar a verdade da barbearia: só fatos confirmados, nada de promessas genéricas.
3. "Hora marcada, sem espera" é a promessa central e deve ser sentida no fluxo (horários claros, confirmação imediata).
4. O painel é ferramenta de trabalho: rápido de ler entre um cliente e outro.
