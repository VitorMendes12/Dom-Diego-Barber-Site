// Banco de dados: PostgreSQL (Supabase). Configure DATABASE_URL no .env e na Vercel.
const crypto = require('crypto');
const { Pool } = require('pg');
const SCHEMA = require('./schema');

let pool = null;
let ready = null;

function getPool() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL não definido. Copie a connection string do Supabase (Transaction pooler, porta 6543) para o .env e para as variáveis da Vercel.');
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  pool = new Pool({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: false },
    max: process.env.VERCEL ? 3 : 10,   // funções da Vercel: poucas conexões por instância
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });
  pool.on('error', (e) => console.error('Erro na conexão com o banco:', e.message));
  return pool;
}

const SEED_SERVICES = [
  ['Corte de cabelo', 'Corte na tesoura ou máquina, com acabamento.'],
  ['Barba', 'Barba modelada com toalha quente e navalha.'],
  ['Cabelo + Barba', 'O combo completo.'],
  ['Pezinho / Acabamento', 'Contorno e acabamento entre cortes.'],
  ['Sobrancelha', 'Limpeza e alinhamento da sobrancelha.'],
];

// Cria as tabelas (se faltarem) e os serviços iniciais, uma vez por processo.
// Um "advisory lock" evita que duas instâncias da Vercel façam isso ao mesmo tempo.
async function init() {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7203019)');
    await client.query(SCHEMA);
    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM services');
    if (rows[0].n === 0) {
      for (const [i, [name, desc]] of SEED_SERVICES.entries()) {
        await client.query('INSERT INTO services (name, description, price_cents, sort) VALUES ($1, $2, NULL, $3)', [name, desc, i]);
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

function ensureReady() {
  if (!ready) ready = init().catch((e) => { ready = null; throw e; });
  return ready;
}

// Executa uma consulta e devolve as linhas. Parâmetros: $1, $2...
async function query(text, params = []) {
  await ensureReady();
  const r = await getPool().query(text, params);
  return r.rows;
}

async function one(text, params = []) {
  return (await query(text, params))[0] || null;
}

const randomToken = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

// Lê uma configuração; se não existir e houver gerador, cria (sem conflito entre instâncias).
async function getSetting(key, generate) {
  const row = await one('SELECT value FROM settings WHERE key = $1', [key]);
  if (row) return row.value;
  if (!generate) return null;
  await query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [key, generate()]);
  return (await one('SELECT value FROM settings WHERE key = $1', [key])).value;
}

async function setSetting(key, value) {
  await query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, value]);
}

const isUniqueViolation = (e) => e && e.code === '23505';

module.exports = { query, one, getSetting, setSetting, randomToken, isUniqueViolation, ensureReady };
