// Configurações gerais da barbearia.
// Valores marcados com process.env podem ser alterados no arquivo .env.

// Horários por dia da semana: 0 = domingo, 1 = segunda, ... 6 = sábado
// Cada dia tem uma lista de períodos [início, fim]. Dia sem período = fechado.
// Para pausa de almoço, use dois períodos (antes e depois da pausa).
const schedule = {
  0: [],                                        // domingo: fechado
  1: [['17:20', '20:00']],                      // segunda
  2: [['17:20', '20:00']],                      // terça
  3: [['17:20', '20:00']],                      // quarta
  4: [['17:20', '20:00']],                      // quinta
  5: [['17:20', '20:00']],                      // sexta
  6: [['07:40', '11:40'], ['13:00', '17:40']],  // sábado, almoço das 11h40 às 13h
};

// Valores derivados (mantêm compatível com o resto do site)
const periods = Object.values(schedule).flat();
const openWeekdays = Object.keys(schedule).map(Number).filter((d) => schedule[d].length > 0);
const openTime = periods.map((p) => p[0]).sort()[0];
const closeTime = periods.map((p) => p[1]).sort().slice(-1)[0];

module.exports = {
  shopName: process.env.SHOP_NAME || 'Barbearia Dom Diego',
  shopAddress: process.env.SHOP_ADDRESS || '',
  shopPhone: process.env.SHOP_PHONE || '',
  shopWhatsapp: process.env.SHOP_WHATSAPP || '', // só números, com DDI. Ex: 5511999999999

  timezone: 'America/Sao_Paulo',

  schedule,
  openWeekdays,
  openTime,
  closeTime,

  slotMinutes: 40,          // duração de cada atendimento
  minAdvanceMinutes: 120,   // antecedência mínima para o cliente agendar (2h)
  maxDaysAhead: 60,         // até quantos dias à frente o cliente pode agendar
};
