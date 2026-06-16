const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
const port = process.env.PORT || 3333;
const sessions = new Map();

app.use(cors({ origin: true }));
app.use(express.json());

function now() {
  return new Date().toISOString();
}

function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

function clampProgress(value) {
  return Math.max(0, Math.min(100, Number(value || 0)));
}

function mapTask(row) {
  return {
    id: row.id,
    userId: row.user_id,
    goalId: row.goal_id ?? undefined,
    title: row.title,
    category: row.category,
    priority: row.priority,
    dueDate: row.due_date ?? undefined,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
  };
}

function mapGoal(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    progress: row.progress,
    createdAt: row.created_at,
  };
}

function createToken(userId) {
  const token = `lp-${userId}-${cryptoRandom()}`;
  sessions.set(token, userId);
  return token;
}

function cryptoRandom() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function requireUser(req, res, next) {
  const authHeader = req.header("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const tokenUserId = token ? sessions.get(token) : undefined;
  const userId = Number(tokenUserId || req.header("x-user-id"));

  if (!userId) {
    return res.status(401).json({ error: "Missing auth token." });
  }

  const user = await db.get("SELECT * FROM users WHERE id = ?", [userId]);
  if (!user) {
    return res.status(401).json({ error: "Invalid user." });
  }

  req.user = user;
  next();
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "lifepilot-backend" });
});

app.post("/auth/signup", async (req, res) => {
  const username = normalizeUsername(req.body.username);
  const password = String(req.body.password || "");

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  try {
    const result = await db.run(
      "INSERT INTO users (username, password, created_at) VALUES (?, ?, ?)",
      [username, password, now()]
    );

    const user = await db.get("SELECT * FROM users WHERE id = ?", [result.lastInsertRowid]);
    return res.status(201).json({
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.created_at,
      },
      token: createToken(user.id),
    });
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) {
      return res.status(409).json({ error: "User already exists." });
    }

    return res.status(500).json({ error: "Could not create user." });
  }
});

app.post("/auth/login", async (req, res) => {
  const username = normalizeUsername(req.body.username);
  const password = String(req.body.password || "");

  const user = await db.get(
    "SELECT * FROM users WHERE username = ? AND password = ?",
    [username, password]
  );

  if (!user) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  return res.json({
    user: {
      id: user.id,
      username: user.username,
      createdAt: user.created_at,
    },
    token: createToken(user.id),
  });
});

app.get("/tasks", requireUser, async (req, res) => {
  const rows = await db.all(
    `SELECT * FROM tasks
     WHERE user_id = ?
     ORDER BY completed ASC, due_date IS NULL ASC, due_date ASC, id DESC`,
    [req.user.id]
  );

  res.json({ tasks: rows.map(mapTask) });
});

app.post("/tasks", requireUser, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const category = String(req.body.category || "Pessoal");
  const priority = String(req.body.priority || "Media");
  const goalId = req.body.goalId ? Number(req.body.goalId) : null;
  const dueDate = req.body.dueDate || null;

  if (!title) {
    return res.status(400).json({ error: "Task title is required." });
  }

  const result = await db.run(
    `INSERT INTO tasks
      (user_id, goal_id, title, category, priority, due_date, completed, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [req.user.id, goalId, title, category, priority, dueDate, now()]
  );

  const task = await db.get("SELECT * FROM tasks WHERE id = ?", [result.lastInsertRowid]);
  res.status(201).json({ task: mapTask(task) });
});

app.put("/tasks/:id", requireUser, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.get("SELECT * FROM tasks WHERE id = ? AND user_id = ?", [id, req.user.id]);

  if (!existing) {
    return res.status(404).json({ error: "Task not found." });
  }

  const completed =
    typeof req.body.completed === "boolean" ? Number(req.body.completed) : existing.completed;
  const completedAt =
    completed && !existing.completed
      ? now()
      : !completed
        ? null
        : existing.completed_at;

  await db.run(
    `UPDATE tasks
     SET goal_id = ?, title = ?, category = ?, priority = ?, due_date = ?, completed = ?, completed_at = ?
     WHERE id = ? AND user_id = ?`,
    [
      req.body.goalId ? Number(req.body.goalId) : null,
      String(req.body.title ?? existing.title).trim(),
      String(req.body.category ?? existing.category),
      String(req.body.priority ?? existing.priority),
      req.body.dueDate ?? existing.due_date,
      completed,
      completedAt,
      id,
      req.user.id,
    ]
  );

  const task = await db.get("SELECT * FROM tasks WHERE id = ?", [id]);
  res.json({ task: mapTask(task) });
});

app.delete("/tasks/:id", requireUser, async (req, res) => {
  const result = await db.run(
    "DELETE FROM tasks WHERE id = ? AND user_id = ?",
    [Number(req.params.id), req.user.id]
  );

  if (!result.changes) {
    return res.status(404).json({ error: "Task not found." });
  }

  res.status(204).send();
});

app.get("/goals", requireUser, async (req, res) => {
  const rows = await db.all("SELECT * FROM goals WHERE user_id = ? ORDER BY id DESC", [req.user.id]);
  res.json({ goals: rows.map(mapGoal) });
});

app.post("/goals", requireUser, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const progress = clampProgress(req.body.progress);

  if (!title) {
    return res.status(400).json({ error: "Goal title is required." });
  }

  const result = await db.run(
    "INSERT INTO goals (user_id, title, progress, created_at) VALUES (?, ?, ?, ?)",
    [req.user.id, title, progress, now()]
  );

  const goal = await db.get("SELECT * FROM goals WHERE id = ?", [result.lastInsertRowid]);
  res.status(201).json({ goal: mapGoal(goal) });
});

app.put("/goals/:id", requireUser, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.get("SELECT * FROM goals WHERE id = ? AND user_id = ?", [id, req.user.id]);

  if (!existing) {
    return res.status(404).json({ error: "Goal not found." });
  }

  await db.run(
    "UPDATE goals SET title = ?, progress = ? WHERE id = ? AND user_id = ?",
    [
      String(req.body.title ?? existing.title).trim(),
      clampProgress(req.body.progress ?? existing.progress),
      id,
      req.user.id,
    ]
  );

  const goal = await db.get("SELECT * FROM goals WHERE id = ?", [id]);
  res.json({ goal: mapGoal(goal) });
});

app.delete("/goals/:id", requireUser, async (req, res) => {
  const result = await db.run(
    "DELETE FROM goals WHERE id = ? AND user_id = ?",
    [Number(req.params.id), req.user.id]
  );

  if (!result.changes) {
    return res.status(404).json({ error: "Goal not found." });
  }

  res.status(204).send();
});

async function start() {
  await db.initDatabase();
  app.listen(port, () => {
    console.log(`LifePilot API running on http://127.0.0.1:${port}`);
  });
}

start().catch((error) => {
  console.error("Could not start LifePilot API", error);
  process.exit(1);
});
