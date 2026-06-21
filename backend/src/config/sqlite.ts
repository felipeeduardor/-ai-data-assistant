import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import logger from './logger';

const DB_PATH = path.resolve(__dirname, '../../database/local.db');

// Garante que o diretório existe
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new Database(DB_PATH);

// Habilita WAL para melhor performance
db.pragma('journal_mode = WAL');

function seedDatabase() {
  const tableCount = db.prepare(`SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name='users'`).get() as { count: number };

  if (tableCount.count > 0) return;

  logger.info('🌱 Criando banco de dados local com dados de exemplo...');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      state TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT,
      price REAL NOT NULL,
      stock INTEGER DEFAULT 0,
      description TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      product_id INTEGER,
      quantity INTEGER DEFAULT 1,
      total REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    INSERT INTO users (name, email, state, status) VALUES
      ('Ana Silva', 'ana.silva@email.com', 'SP', 'active'),
      ('Bruno Costa', 'bruno.costa@email.com', 'RJ', 'active'),
      ('Carla Mendes', 'carla.mendes@email.com', 'MG', 'inactive'),
      ('Diego Alves', 'diego.alves@email.com', 'SP', 'active'),
      ('Elena Santos', 'elena.santos@email.com', 'RS', 'active'),
      ('Felipe Rocha', 'felipe.rocha@email.com', 'BA', 'active'),
      ('Gabriela Lima', 'gabriela.lima@email.com', 'SP', 'inactive'),
      ('Henrique Nunes', 'henrique.nunes@email.com', 'PR', 'active'),
      ('Isabela Ferreira', 'isabela.ferreira@email.com', 'RJ', 'active'),
      ('João Pereira', 'joao.pereira@email.com', 'SP', 'active');

    INSERT INTO products (name, category, price, stock, description) VALUES
      ('Notebook Pro', 'Eletrônicos', 3499.99, 15, 'Notebook de alta performance'),
      ('Mouse Wireless', 'Periféricos', 89.90, 50, 'Mouse sem fio ergonômico'),
      ('Teclado Mecânico', 'Periféricos', 299.90, 30, 'Teclado mecânico RGB'),
      ('Monitor 27"', 'Eletrônicos', 1299.99, 10, 'Monitor Full HD 144Hz'),
      ('Headset Gamer', 'Periféricos', 199.90, 25, 'Headset com microfone'),
      ('Webcam HD', 'Periféricos', 149.90, 20, 'Webcam 1080p'),
      ('SSD 1TB', 'Armazenamento', 399.90, 40, 'SSD NVMe ultrarrápido'),
      ('Memória RAM 16GB', 'Componentes', 249.90, 35, 'DDR4 3200MHz'),
      ('Cadeira Gamer', 'Móveis', 899.90, 8, 'Cadeira ergonômica'),
      ('Mesa Gamer', 'Móveis', 599.90, 12, 'Mesa com suporte para monitor');

    INSERT INTO orders (user_id, product_id, quantity, total, status) VALUES
      (1, 1, 1, 3499.99, 'aprovado'),
      (1, 2, 2, 179.80, 'aprovado'),
      (2, 4, 1, 1299.99, 'pendente'),
      (3, 3, 1, 299.90, 'aprovado'),
      (4, 5, 1, 199.90, 'cancelado'),
      (5, 7, 2, 799.80, 'aprovado'),
      (6, 8, 1, 249.90, 'aprovado'),
      (7, 9, 1, 899.90, 'pendente'),
      (8, 6, 1, 149.90, 'aprovado'),
      (9, 10, 1, 599.90, 'aprovado'),
      (10, 2, 3, 269.70, 'aprovado'),
      (2, 1, 1, 3499.99, 'aprovado');
  `);

  logger.info('✅ Banco de dados local criado com sucesso!');
}

seedDatabase();

export default db;
