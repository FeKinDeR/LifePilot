const fs = require("node:fs");
const path = require("node:path");
const initSqlJs = require("sql.js");

const dataDir = path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "lifepilot.sqlite");

let database;

function normalizeParams(params) {
  return params.map((value) => (value === undefined ? null : value));
}

function saveDatabase() {
  const data = database.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

function runRaw(sql, params = []) {
  const statement = database.prepare(sql);
  statement.bind(normalizeParams(params));
  while (statement.step()) {
    // consume statement
  }
  statement.free();
}

function getLastInsertId() {
  const result = database.exec("SELECT last_insert_rowid() AS id");
  return Number(result[0]?.values?.[0]?.[0] ?? 0);
}

function getRowsModified() {
  return database.getRowsModified();
}

async function initDatabase() {
  if (database) return database;

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const wasmDir = path.dirname(require.resolve("sql.js/dist/sql-wasm.wasm"));
  const SQL = await initSqlJs({
    locateFile: (file) => path.join(wasmDir, file),
  });

  database = fs.existsSync(dbPath)
    ? new SQL.Database(fs.readFileSync(dbPath))
    : new SQL.Database();

  database.run("PRAGMA foreign_keys = ON");

  database.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      goal_id INTEGER,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      due_date TEXT,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE SET NULL
    );
  `);

  runRaw(
    "INSERT OR IGNORE INTO users (username, password, created_at) VALUES (?, ?, ?)",
    ["felipe", "123456", "2026-06-16T00:00:00.000Z"]
  );

  saveDatabase();
  return database;
}

async function run(sql, params = []) {
  await initDatabase();
  runRaw(sql, params);
  const result = {
    changes: getRowsModified(),
    lastInsertRowid: getLastInsertId(),
  };
  saveDatabase();
  return result;
}

async function get(sql, params = []) {
  await initDatabase();
  const statement = database.prepare(sql);
  statement.bind(normalizeParams(params));
  const row = statement.step() ? statement.getAsObject() : undefined;
  statement.free();
  return row;
}

async function all(sql, params = []) {
  await initDatabase();
  const statement = database.prepare(sql);
  statement.bind(normalizeParams(params));
  const rows = [];

  while (statement.step()) {
    rows.push(statement.getAsObject());
  }

  statement.free();
  return rows;
}

module.exports = {
  all,
  get,
  initDatabase,
  run,
};
