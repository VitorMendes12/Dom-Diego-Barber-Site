// Configurações gerais da barbearia.
// Valores marcados com process.env podem ser alterados no arquivo .env.
module.exports = {
  shopName: process.env.SHOP_NAME || 'Barbearia Dom Diego',
  shopAddress: process.env.SHOP_ADDRESS || '',
  shopPhone: process.env.SHOP_PHONE || '',
  shopWhatsapp: process.env.SHOP_WHATSAPP || '', // só números, com DDI. Ex: 5511999999999

  timezone: 'America/Sao_Paulo',

  // Dias de funcionamento: 0 = domingo, 1 = segunda, ... 6 = sábado
  openWeekdays: [2, 3, 4, 5, 6, 0], // terça a domingo
  openTime: '08:00',
  closeTime: '18:00',

  slotMinutes: 40,          // duração de cada atendimento
  minAdvanceMinutes: 120,   // antecedência mínima para o cliente agendar (2h)
  maxDaysAhead: 60,         // até quantos dias à frente o cliente pode agendar
};
