---
name: Barbearia Dom Diego
description: A vitrine pintada de uma barbearia só com hora marcada, em branco de parede e preto de esmalte.
colors:
  enamel-black: "#000000"
  wall-white: "#ffffff"
  dark-glass: "#0c0c0c"
  soft-wall: "#f6f6f4"
  sill-grey: "#efefed"
  hairline: "#dcdcd9"
  option-rule: "#c9c9c6"
  input-rule: "#8f8f8c"
  muted-ink: "#4d4d4b"
  faint-ink: "#6b6b68"
  disabled-ink: "#8a8a87"
  glass-rule: "rgba(255, 255, 255, 0.75)"
  glass-ink-muted: "rgba(255, 255, 255, 0.78)"
  night-rule: "#5a5a58"
  night-ink-muted: "#d6d6d3"
  danger-red: "#a3160f"
  danger-wash: "#fbeceb"
  danger-night: "#ffb4ad"
  ok-green: "#1d5c32"
  ok-wash: "#edf5ef"
typography:
  display:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "clamp(76px, 15.5vw, 236px)"
    fontWeight: 800
    lineHeight: 0.84
    letterSpacing: "-0.025em"
  display-italic:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "clamp(24px, 3vw, 40px)"
    fontWeight: 500
    lineHeight: 1.55
  headline:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "clamp(40px, 6vw, 72px)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  vacancy:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "clamp(34px, 4vw, 46px)"
    fontWeight: 800
    lineHeight: 1.05
  headline-italic:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1.1
  panel-title:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "clamp(22px, 2.4vw, 28px)"
    fontWeight: 600
    lineHeight: 1.2
  step-number:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1
  body:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  body-admin:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  label:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.55
  button:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.55
    letterSpacing: "0.01em"
  small:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  none: "0px"
  plate: "2px"
spacing:
  hair: "4px"
  tight: "6px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  plate-x: "28px"
  gutter-phone: "16px"
  gutter-tablet: "40px"
  gutter-desktop: "64px"
  section-phone: "72px"
  section: "104px"
components:
  button-plate:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
    typography: "{typography.button}"
    rounded: "{rounded.plate}"
    padding: "0 28px"
    height: "52px"
  button-plate-hover:
    backgroundColor: "{colors.wall-white}"
    textColor: "{colors.enamel-black}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.enamel-black}"
    typography: "{typography.button}"
    rounded: "{rounded.plate}"
    padding: "0 28px"
    height: "52px"
  button-ghost-hover:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
  button-small:
    rounded: "{rounded.plate}"
    padding: "0 14px"
    height: "40px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.danger-red}"
    rounded: "{rounded.plate}"
  button-danger-hover:
    backgroundColor: "{colors.danger-red}"
    textColor: "{colors.wall-white}"
  service-choice:
    backgroundColor: "transparent"
    textColor: "{colors.enamel-black}"
    rounded: "{rounded.none}"
    padding: "14px 12px"
    height: "56px"
  service-choice-selected:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
  day-choice:
    backgroundColor: "transparent"
    textColor: "{colors.enamel-black}"
    rounded: "{rounded.plate}"
    padding: "10px 4px 8px"
    width: "76px"
  day-choice-selected:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
  slot-choice:
    backgroundColor: "transparent"
    textColor: "{colors.enamel-black}"
    rounded: "{rounded.plate}"
    height: "52px"
  slot-choice-selected:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
  slot-choice-reserved:
    backgroundColor: "{colors.sill-grey}"
    textColor: "{colors.disabled-ink}"
  input-field:
    backgroundColor: "{colors.wall-white}"
    textColor: "{colors.enamel-black}"
    rounded: "{rounded.plate}"
    padding: "0 14px"
    height: "52px"
  door-panel:
    textColor: "{colors.wall-white}"
    padding: "0 0 0 28px"
  sill:
    backgroundColor: "{colors.wall-white}"
    textColor: "{colors.enamel-black}"
    padding: "20px 0"
    height: "104px"
  price-row:
    textColor: "{colors.enamel-black}"
    typography: "{typography.title}"
    padding: "18px 0"
  admin-topbar:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
    height: "60px"
  admin-tab:
    backgroundColor: "transparent"
    textColor: "{colors.muted-ink}"
    padding: "14px 12px 12px"
  admin-tab-selected:
    textColor: "{colors.enamel-black}"
  admin-slot-row:
    backgroundColor: "{colors.wall-white}"
    textColor: "{colors.enamel-black}"
    padding: "12px 14px"
  admin-slot-row-booked:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
  admin-slot-row-closed:
    backgroundColor: "{colors.sill-grey}"
  toast:
    backgroundColor: "{colors.enamel-black}"
    textColor: "{colors.wall-white}"
    padding: "12px 18px"
---

# Design System: Barbearia Dom Diego

## Overview

**Creative North Star: "A Vitrine Pintada"**

O site é a vitrine da barbearia vista da calçada. A primeira tela é um vidro escuro (a foto real atrás, em preto e branco, apagada até o tom do salão) com o letreiro pintado à mão em Bodoni Moda: "Barbearia" pequeno em itálico sobre "Dom Diego" enorme, letras brancas com um filete preto por fora. À direita do letreiro fica a porta: um filete vertical branco, "Só com hora marcada", os horários da casa e a próxima vaga livre escrita grande e clicável. Embaixo do vidro, o peitoril branco segura a placa preta "Marcar esse horário".

Da vitrine para dentro, o mundo é papel de parede branco e esmalte preto. Nada fica dentro de caixas ou cartões: serviços, opções de agendamento e linhas da agenda são listas sobre linhas de base, separadas por filetes, como as réguas e tabelas de preço pintadas em barbearias antigas. A cor é quase toda preto e branco; o cinza só aparece como tinta mais fraca, filete fino ou superfície desabilitada. Vermelho e verde existem apenas para avisos de erro e sucesso.

O painel do barbeiro (/admin) é o mesmo mundo em modo de trabalho: fundo de parede suave, barra preta no topo, abas sublinhadas, e a agenda do dia como uma régua de linhas em que o horário ocupado vira uma faixa de esmalte preto. É denso, rápido de ler entre um cliente e outro, e sem enfeite.

**Key Characteristics:**
- Preto puro (#000) e branco puro (#fff) como as duas tintas principais; cinzas só como tinta secundária e filete.
- Letreiro em Bodoni Moda de contraste alto, texto corrido em Hanken Grotesk com números tabulares.
- Listas com filetes em vez de cartões: filete preto de 1,5px abre cada lista, filete cinza de 1px separa as linhas.
- Placas retangulares pretas com cantos de 2px como botões; o escolhido vira esmalte preto.
- Plano por padrão: sem sombras na página pública; profundidade só no vidro (foto, máscara e reflexo diagonal).
- Um único gesto de movimento com caráter: o letreiro é pintado uma vez, da esquerda para a direita.

## Colors

Duas tintas (esmalte preto e branco de parede) e uma escala curta de cinzas quentes quase neutros; cor de verdade só para erro e confirmação.

### Primary
- **Esmalte Preto** (enamel-black): a tinta da casa. Texto, placas (botões), filetes de abertura de lista, opção escolhida, faixa de horário ocupado no painel, rodapé "porta-final", barra do painel, seleção de texto e anel de foco.
- **Branco de Parede** (wall-white): fundo da página pública, letras do letreiro, peitoril, texto sobre preto, superfícies de linha no painel.

### Neutral
- **Vidro Escuro** (dark-glass): fundo da vitrine quando não há foto, e o escuro onde a foto se dissolve.
- **Parede Suave** (soft-wall): fundo do painel do barbeiro, para as linhas brancas da agenda se destacarem.
- **Cinza Peitoril** (sill-grey): superfície de estado: horário reservado no site, horário fechado no painel, fundo de foto carregando, hover das linhas de serviço, `code`.
- **Filete Fino** (hairline): filete de 1px entre linhas de lista (preços, passos, opções, agenda, serviços).
- **Filete de Opção** (option-rule): borda de 1px das opções de dia e horário e do botão fantasma pequeno.
- **Filete de Campo** (input-rule): borda de 1px dos campos de formulário; mais escura que o filete de opção para o campo ser lido como lugar de escrever.
- **Tinta Apagada** (muted-ink): texto secundário (introduções, descrições, abas inativas, sublinhas da agenda). 8,6:1 sobre branco.
- **Tinta Fraca** (faint-ink): dicas, vazios, rótulos pequenos como "até 09:20". 5,3:1 sobre branco.
- **Tinta Desabilitada** (disabled-ink): dias e horários indisponíveis.
- **Filete do Vidro** (glass-rule): o filete branco translúcido da porta e da linha do rodapé sobre preto.
- **Tinta Apagada do Vidro** (glass-ink-muted): rótulos da porta ("Terça a domingo", "Próxima vaga livre") sobre o vidro.
- **Filete Noturno** (night-rule): borda dos botões fantasma sobre preto (barra do painel, linha ocupada).
- **Tinta Noturna** (night-ink-muted): texto de apoio no rodapé preto.

### Tertiary
- **Vermelho de Aviso** (danger-red) com **Lavagem de Aviso** (danger-wash): erros, botão de cancelar, etiqueta "Fechado", aviso de erro.
- **Vermelho Noturno** (danger-night): o botão de cancelar dentro da faixa preta de horário ocupado.
- **Verde de Confirmação** (ok-green) com **Lavagem de Confirmação** (ok-wash): aviso de sucesso.

### Named Rules
**The Two Paints Rule.** O mundo é pintado com duas tintas, preto #000 e branco #fff. Cinza nunca é cor de marca: é tinta mais fraca, filete ou estado desabilitado. Não existe cor de destaque; o destaque é inverter (preto vira branco, branco vira preto).

**The Warning-Only Color Rule.** Vermelho e verde aparecem só para erro, cancelamento e confirmação. Nunca como decoração, nunca em títulos.

## Typography

**Display Font:** Bodoni Moda (com Bodoni 72, Didot, serif), auto-hospedada com itálico, pesos 400 a 900
**Body Font:** Hanken Grotesk (com system-ui, -apple-system, Segoe UI, sans-serif), auto-hospedada, pesos 100 a 900

**Character:** Bodoni Moda é o pincel do letreirista: contraste extremo, hastes finas como fio de cabelo, itálico com gesto. Hanken Grotesk é a voz de balcão: clara, calma, com números tabulares para horários e preços alinharem.

### Hierarchy
- **Display** (800, clamp(76px, 15.5vw, 236px), 0.84): só o nome "Dom Diego" no letreiro da vitrine, em duas linhas, letra branca com filete preto por fora.
- **Display Italic** (itálico 500, clamp(24px, 3vw, 40px)): "Barbearia" acima do nome, no letreiro.
- **Headline** (700, clamp(40px, 6vw, 72px), 1, -0.025em): títulos de seção ("Serviços", "Marque seu horário"), confirmação "Está marcado." (até 64px) e nome no rodapé.
- **Vacancy** (800, clamp(34px, 4vw, 46px), 1.05, sublinhado de 2px): a próxima vaga livre, na porta. É o dado mais importante da primeira tela.
- **Headline Italic** (itálico 500, 30px, 1.1): "Só com hora marcada" na porta; a mesma voz em 22px nos subtítulos do rodapé, 20px no rótulo do dia no painel e 18px no subtítulo do login.
- **Panel Title** (700, 34px, -0.02em): títulos das abas do painel.
- **Title** (600, clamp(22px, 2.4vw, 28px), 1.2): nome e preço na tabela de serviços; o preço na opção de serviço usa 20px.
- **Step Number** (700, 40px; 30px no celular): números 1 a 4 na margem do agendamento e o número do dia (30px) nas opções de dia.
- **Body** (400, 17px, 1.55, números tabulares): texto corrido do site; 16px no painel. Introduções limitadas a 52ch.
- **Label** (600, 15px): rótulos de campo; títulos de passo usam 600 a 19px.
- **Button** (600, 16px, +0.01em): texto das placas; 14px nas placas pequenas.
- **Small** (400, 14px): dicas, sublinhas, rodapé; 12-13px para dia da semana, mês e contagem de vagas.

### Named Rules
**The Signpainter Rule.** Bodoni Moda é para o que estaria pintado no vidro ou na tabela: nomes, títulos, preços, números de passo, datas e a vaga livre. Tudo que se lê como instrução, rótulo ou texto corrido é Hanken Grotesk.

**The Outline-Outside Rule.** Letra branca sobre o vidro leva o filete preto por fora (quatro sombras de 1px sem desfoque), nunca um `text-stroke` preto, que come as hastes finas da Bodoni. O `text-stroke` branco existe só como o risco de rascunho durante a pintura e some no fim.

## Layout

Coluna única centralizada com largura máxima de 1280px e margem lateral (gutter) de 16px no celular, 40px a partir de 768px e 64px a partir de 1200px. Seções têm 104px de respiro vertical (72px abaixo de 900px) e são separadas por um filete preto de 1,5px, nunca por mudança de fundo.

A vitrine ocupa a altura da tela menos o peitoril (100svh - 104px). No desktop, letreiro e porta dividem a largura em uma coluna flexível e outra de 280 a 360px, alinhadas pela base; a foto ocupa até 52% da largura à direita (máx. 760px), dissolvida em máscara horizontal. Abaixo de 900px tudo empilha: letreiro em cima, porta embaixo com o filete passando de vertical para horizontal, e a foto vira faixa superior (78% da altura) dissolvida para baixo.

Serviços usam duas colunas 4/12 + 8/12 (título e introdução à esquerda, tabela à direita), viram uma coluna abaixo de 900px. O agendamento é uma régua de passos: número na margem (64px; 36px no celular) e conteúdo à direita, 32px de respiro por passo. Dias rolam na horizontal com encaixe; horários formam grade automática de colunas com mínimo de 96px e 6px de vão. Opções de serviço ficam em no máximo 640px de largura.

O painel usa o mesmo container, linhas de agenda em grade 88px / flexível / ações (60px no celular, com as ações descendo para a linha de baixo), e telas de formulário em 380px + coluna flexível, empilhando abaixo de 860px.

**The Ruled Page Rule.** O ritmo vertical vem dos filetes, não de caixas: 1,5px preto abre uma lista ou seção, 1px cinza (#dcdcd9) separa itens. Um bloco novo começa numa linha, não numa borda fechada.

## Elevation & Depth

A página pública é plana. A única profundidade é o vidro: a foto real em preto e branco (grayscale, contraste 1,08, brilho 0,62; 0,42 no celular) atrás de uma máscara que a dissolve no escuro, um reflexo diagonal branco a 7,5% a 112 graus e um véu vertical que escurece a base para o letreiro e a porta lerem. Não há sombra em botões, opções, listas ou fotos.

No painel, sombra só aparece em camadas que flutuam sobre a ferramenta: a janela (modal) e o aviso (toast). A camada atrás da janela é preto a 50%.

### Shadow Vocabulary
- **Janela** (`box-shadow: 0 24px 48px -16px rgba(0, 0, 0, .35)`): só a janela do painel.
- **Aviso** (`box-shadow: 0 12px 32px -10px rgba(0, 0, 0, .4)`): só o aviso fixo no rodapé do painel.

### Named Rules
**The Glass-Only Depth Rule.** Profundidade na página pública só existe dentro do vidro da vitrine. Fora dele, superfícies são planas e separadas por filetes.

## Shapes

Formas retangulares e retas. Placas, opções de dia e horário, campos e avisos têm cantos de 2px, só o bastante para não cortar; linhas de lista (opção de serviço, linhas do painel), caixas do painel, janela e aviso têm canto reto. Bordas são filetes, em três pesos: 1,5px preto para abrir listas, seções, o peitoril e a porta (em branco translúcido sobre o vidro); 1px cinza entre itens e em opções e campos; 2px pontilhado preto como pontilhado de preço entre nome e valor. A aba ativa do painel é marcada por um traço inferior de 3px. Fotos da galeria são cortadas em 4:5 (a primeira ocupa 8 de 12 colunas e duas linhas), em preto e branco, com 8px de vão e sem cantos arredondados.

## Components

### Buttons (placas)
Placas pintadas: retangulares, chapadas, firmes.
- **Shape:** retângulo com cantos de 2px, borda de 1,5px da mesma cor do fundo, altura mínima de 52px, 28px de lado.
- **Primary:** esmalte preto com texto branco, 600 a 16px.
- **Hover / Focus:** em ponteiro fino, a placa se inverte (branco com texto e borda pretos) em 150ms. Ao pressionar, escala 0,97 em 160ms com a curva ease-out. Foco: contorno preto de 2px afastado 3px (branco sobre a vitrine, rodapé, barra do painel e linha ocupada).
- **Ghost:** transparente com borda e texto pretos; no hover, vira placa preta.
- **Small:** 40px de altura, 14px de lado, borda de 1px; a fantasma pequena usa o filete de opção como borda.
- **Danger:** transparente, texto vermelho, borda vermelha clara (#d9a5a1); no hover fica vermelha chapada.
- **Disabled:** opacidade 0,35.

### Price Table (tabela pintada)
A tabela de preços da parede, não uma grade de cartões.
- Lista aberta por filete preto de 1,5px; cada linha tem 18px de respiro e filete cinza de 1px embaixo.
- Nome e preço em Bodoni Moda 600 (título), ligados por um pontilhado preto de 2px que preenche o espaço; sem preço cadastrado, o pontilhado some.
- Descrição em Tinta Apagada a 15px, 4px abaixo.

### Service Choice (linha de serviço)
- Linhas da mesma tabela, sem cantos e sem borda lateral, aberta por filete preto e separadas por filete cinza; mínimo 56px de altura, 14px por 12px de respiro.
- Nome em 600 a 17px à esquerda, preço em Bodoni Moda 600 a 20px à direita.
- Hover: fundo Cinza Peitoril. Escolhida: faixa de esmalte preto com texto branco.

### Day and Slot Choices
- **Dia:** opção de 76px de largura em faixa rolável, borda de 1px no filete de opção, cantos de 2px; dia da semana em minúsculas a 13px, número em Bodoni Moda 700 a 30px, mês a 13px e contagem de vagas a 12px na Tinta Fraca. Indisponível: sem borda, tinta desabilitada, com "lotado" ou "fechado".
- **Horário:** opção de 52px de altura, 600 a 17px. Reservado: sem borda, fundo Cinza Peitoril, tinta desabilitada, 400, com "reservado" a 11px.
- **Estados:** hover escurece a borda para preto; escolhido vira esmalte preto com texto branco; pressionar escala 0,97 em 160ms; cores mudam em 120ms.

### Inputs / Fields
- **Style:** fundo branco, borda de 1px no Filete de Campo, cantos de 2px, 52px de altura, 14px de lado; placeholder #767673. Rótulo em 600 a 15px, 6px acima.
- **Focus:** borda preta mais um anel preto de 1px (sem brilho), em 150ms.
- **Error:** aviso em Lavagem de Aviso com texto em Vermelho de Aviso, 12px por 14px, cantos de 2px.

### Navigation
- **Vitrine:** marca "Dom Diego" em Bodoni Moda 700 a 22px à esquerda; links em 15px, sem sublinhado, com 28px entre eles, sublinhado no hover. No celular, só o último link (Agendar) fica.
- **Painel:** barra preta fixa de 60px com a marca e "painel" em itálico; abas em linha sobre fundo branco, 500 a 15px em Tinta Apagada; a ativa fica preta, 600, com traço inferior de 3px. Mudança em 150ms.

### The Door (porta)
O painel de informação pintado ao lado do letreiro.
- Filete vertical de 1,5px em branco translúcido à esquerda e 28px de recuo; no celular, o filete vira horizontal em cima, com 24px de respiro e sem recuo.
- "Só com hora marcada" em Bodoni itálico 500 a 30px; lista de rótulo e valor em linhas de 7px de respiro, rótulos na Tinta Apagada do Vidro.
- A próxima vaga livre em Bodoni 800 (vacancy), sublinhada com 2px, tocando nela o dia e a hora já vêm escolhidos. Sem vaga, "Agenda cheia por enquanto" em itálico a 24px.

### The Sill (peitoril)
- Faixa branca abaixo do vidro com filete preto de 1,5px em cima, mínimo de 104px de altura, 20px de respiro vertical.
- Segura a placa principal e uma frase em Tinta Apagada com link preto.

### Booking Steps
- Cada passo é uma linha da régua: filete de 1px em cima (1,5px preto no primeiro), 32px de respiro, número em Bodoni na margem esquerda, título em 600 a 19px.
- O resumo antes de confirmar é uma frase em Bodoni Moda 400 de 22 a 28px. A confirmação substitui o formulário: filete preto, "Está marcado." em display e as placas de salvar na agenda.

### Admin Rows (agenda do dia)
A agenda como régua de linhas, não como cartões.
- Lista aberta por filete preto de 1px; linha branca com 12px por 14px de respiro, filete cinza de 1px embaixo, grade horário / conteúdo / ações.
- Horário em 600 com "até HH:MM" em 12px. Nome em 600 com etiqueta do serviço; sublinha em 14px na Tinta Apagada.
- **Ocupado:** a linha vira faixa de esmalte preto com texto branco, sublinhas em #c8c8c5, placas fantasma com Filete Noturno e cancelar em Vermelho Noturno.
- **Fechado:** fundo Cinza Peitoril com etiqueta "Fechado" em vermelho. **Passado:** opacidade 0,5. Cancelado na lista: opacidade 0,55.
- A lista de agendamentos usa a mesma linha com coluna de data de 120px.

### Admin Overlays
- **Janela:** branca, borda preta de 1px, canto reto, 26px de respiro, até 520px; título em Bodoni 700 a 26px. Entra com escala de 0,96 para 1 e opacidade em 250ms ease-out; o fundo escuro entra em 200ms.
- **Aviso:** faixa preta (vermelha para erro) centrada a 24px do rodapé, 500 a 15px; sobe e aparece em 400ms.
- **Seletor segmentado:** botões brancos dentro de moldura preta de 1px com 3px de vão; o escolhido é preto.

## Do's and Don'ts

### Do:
- **Do** pintar com duas tintas: preto #000 para texto, placas e escolha; branco #fff para fundo e letra sobre o vidro.
- **Do** separar conteúdo com filetes: 1,5px preto para abrir uma lista ou seção, 1px #dcdcd9 entre itens.
- **Do** usar placas retangulares de cantos 2px e 52px de altura como botões; o hover inverte as tintas.
- **Do** marcar a opção escolhida como esmalte preto com texto branco (serviço, dia, horário, segmento, horário ocupado no painel).
- **Do** usar Bodoni Moda só para o que seria pintado (nome, títulos, preços, números, datas, vaga livre) e Hanken Grotesk para todo o resto, com números tabulares.
- **Do** mostrar fotos reais do dono em preto e branco, sem esticar além do tamanho original.
- **Do** manter o gesto de pintar o letreiro (1200ms, cubic-bezier(0.77, 0, 0.175, 1)) como o único movimento de chegada, e mostrar o letreiro pronto com movimento reduzido.
- **Do** manter o retorno de toque curto: escala 0,97 em 160ms com cubic-bezier(0.23, 1, 0.32, 1), cores em 120-150ms.

### Don't:
- **Don't** colocar serviços, horários ou agendamentos em cartões ou caixas com sombra; são linhas de uma tabela pintada.
- **Don't** introduzir uma cor de destaque. Vermelho e verde são só para erro, cancelamento e confirmação.
- **Don't** usar sombra na página pública; profundidade só dentro do vidro.
- **Don't** contornar a letra do letreiro com `text-stroke` preto; o filete preto vai por fora.
- **Don't** arredondar placas, opções e campos além de 2px.
- **Don't** usar fotos de banco de imagem nem esticar as fotos do dono (cerca de 550px de largura) para fundo de tela cheia.
