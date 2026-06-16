import { KeyboardEvent, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import {
  clearAuthToken,
  clearCurrentUsername,
  demoUser,
  getGoalStorageKey,
  getTaskStorageKey,
  readAuthToken,
  readCurrentUsername,
  readDarkMode,
  readJson,
  readUsers,
  saveAuthToken,
  saveCurrentUsername,
  saveDarkMode,
  saveUsers,
  writeJson,
} from "./storage";

type User = {
  id?: number;
  username: string;
  password: string;
  createdAt: string;
};

type Priority = "Alta" | "Media" | "Baixa";
type Category = "Estudo" | "Trabalho" | "Financeiro" | "Saude" | "Pessoal";
type TaskStatusFilter = "all" | "open" | "completed" | "overdue" | "today";
type Route = "dashboard" | "history" | "report";

type Task = {
  id: number;
  title: string;
  category: Category;
  priority: Priority;
  goalId?: number;
  completed: boolean;
  createdAt?: string;
  completedAt?: string;
  dueDate?: string;
};

type Goal = {
  id: number;
  title: string;
  progress: number;
  createdAt?: string;
};

const categoryOptions: Category[] = ["Estudo", "Trabalho", "Financeiro", "Saude", "Pessoal"];
const priorityOptions: Priority[] = ["Alta", "Media", "Baixa"];
const statusFilters: Array<{ value: TaskStatusFilter; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "open", label: "Abertas" },
  { value: "today", label: "Hoje" },
  { value: "overdue", label: "Atrasadas" },
  { value: "completed", label: "Concluidas" },
];

const categoryLabels: Record<Category, string> = {
  Estudo: "Estudo",
  Trabalho: "Trabalho",
  Financeiro: "Financeiro",
  Saude: "Saude",
  Pessoal: "Pessoal",
};

const priorityLabels: Record<Priority, string> = {
  Alta: "Alta",
  Media: "Media",
  Baixa: "Baixa",
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const initialTasks: Task[] = [
  {
    id: 1,
    title: "Estudar React por 45 minutos",
    category: "Estudo",
    priority: "Alta",
    goalId: 1,
    completed: false,
    createdAt: new Date().toISOString(),
    dueDate: todayIso(),
  },
  {
    id: 2,
    title: "Revisar projeto FIAP",
    category: "Trabalho",
    priority: "Media",
    goalId: 3,
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 3,
    title: "Pagar conta de telefone",
    category: "Financeiro",
    priority: "Alta",
    completed: false,
    createdAt: new Date().toISOString(),
  },
];

const initialGoals: Goal[] = [
  { id: 1, title: "Aprender Java em 60 dias", progress: 32 },
  { id: 2, title: "Estudar 1h por dia", progress: 56 },
  { id: 3, title: "Organizar rotina semanal", progress: 74 },
];

const suggestions: Array<Pick<Task, "title" | "category" | "priority" | "dueDate" | "goalId">> = [
  { title: "Estudar React por 45 minutos agora", category: "Estudo", priority: "Alta", dueDate: todayIso(), goalId: 2 },
  { title: "Organizar a rotina de amanha", category: "Pessoal", priority: "Media", goalId: 3 },
  { title: "Revisar o plano de estudos de Java", category: "Estudo", priority: "Alta", goalId: 1 },
];

function formatDate(value?: string) {
  if (!value) return "Sem prazo";

  const date = new Date(value.includes("T") ? value : `${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Sem prazo";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(date);
}

function isToday(value?: string) {
  return Boolean(value && value === todayIso());
}

function isOverdue(task: Task) {
  return Boolean(task.dueDate && task.dueDate < todayIso() && !task.completed);
}

function getStartOfWeek(date = new Date()) {
  const next = new Date(date);
  const day = next.getDay();
  const distanceFromMonday = day === 0 ? 6 : day - 1;
  next.setDate(next.getDate() - distanceFromMonday);
  next.setHours(0, 0, 0, 0);
  return next;
}

function isTaskInCurrentWeek(task: Task) {
  const start = getStartOfWeek();
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  const referenceValue = task.completedAt ?? task.dueDate ?? task.createdAt;
  if (!referenceValue) return false;
  const referenceDate = new Date(referenceValue.includes("T") ? referenceValue : `${referenceValue}T12:00:00`);
  return referenceDate >= start && referenceDate < end;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function getPriorityWeight(priority: Priority) {
  return { Alta: 0, Media: 1, Baixa: 2 }[priority];
}

function getPriorityClass(priority: Priority) {
  return priority === "Media" ? "media" : priority.toLowerCase();
}

export default function App() {
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authToken, setAuthToken] = useState<string | null>(() => readAuthToken());
  const [showPassword, setShowPassword] = useState(false);

  const [users, setUsers] = useState<User[]>(() => {
    return readUsers<User>();
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const storedUsername = readCurrentUsername();
    if (!storedUsername) return null;
    return readUsers<User>().find((user) => user.username === storedUsername) ?? null;
  });

  const [taskText, setTaskText] = useState("");
  const [taskCategory, setTaskCategory] = useState<Category>("Estudo");
  const [taskPriority, setTaskPriority] = useState<Priority>("Media");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskGoalId, setTaskGoalId] = useState("");
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>(initialGoals);
  const [goalText, setGoalText] = useState("");
  const [goalProgress, setGoalProgress] = useState(0);
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
  const [route, setRoute] = useState<Route>("dashboard");
  const [dark, setDark] = useState(false);
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>("all");
  const [taskCategoryFilter, setTaskCategoryFilter] = useState<"all" | Category>("all");
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<"all" | Priority>("all");
  const [historyFilter, setHistoryFilter] = useState<"all" | "completed" | "open">("all");

  const taskStorageKey = currentUser ? getTaskStorageKey(currentUser.username) : "lp-tasks-guest";
  const goalStorageKey = currentUser ? getGoalStorageKey(currentUser.username) : "lp-goals-guest";

  useEffect(() => {
    setDark(readDarkMode());
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    saveDarkMode(dark);
  }, [dark]);

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    if (currentUser) {
      saveCurrentUsername(currentUser.username);
    } else {
      clearCurrentUsername();
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      setTasks([]);
      setGoals(initialGoals);
      return;
    }

    if (!currentUser.id) {
      setTasks(readJson<Task[]>(taskStorageKey, initialTasks));
      return;
    }

    let cancelled = false;

    api
      .listTasks(currentUser.id, authToken ?? undefined)
      .then(({ tasks: apiTasks }) => {
        if (!cancelled) setTasks(apiTasks as Task[]);
      })
      .catch(() => {
        if (!cancelled) setTasks(readJson<Task[]>(taskStorageKey, initialTasks));
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, taskStorageKey, authToken]);

  useEffect(() => {
    if (!currentUser) return;

    if (!currentUser.id) {
      setGoals(readJson<Goal[]>(goalStorageKey, initialGoals));
      return;
    }

    let cancelled = false;

    api
      .listGoals(currentUser.id, authToken ?? undefined)
      .then(({ goals: apiGoals }) => {
        if (!cancelled) setGoals(apiGoals as Goal[]);
      })
      .catch(() => {
        if (!cancelled) setGoals(readJson<Goal[]>(goalStorageKey, initialGoals));
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, goalStorageKey, authToken]);

  useEffect(() => {
    if (!currentUser) return;

    writeJson(taskStorageKey, tasks);
  }, [tasks, currentUser, taskStorageKey]);

  useEffect(() => {
    if (!currentUser) return;

    writeJson(goalStorageKey, goals);
  }, [goals, currentUser, goalStorageKey]);

  const openTasks = tasks.filter((task) => !task.completed);
  const totalTasks = tasks.length;
  const pendingTasks = openTasks.length;
  const completedTasks = tasks.filter((task) => task.completed).length;
  const highPriorityTasks = openTasks.filter((task) => task.priority === "Alta").length;
  const overdueTasks = tasks.filter(isOverdue).length;
  const todayTasks = openTasks.filter((task) => isToday(task.dueDate)).length;
  const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const nextFocus = [...openTasks].sort((a, b) => {
    if (isOverdue(a) !== isOverdue(b)) return isOverdue(a) ? -1 : 1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return getPriorityWeight(a.priority) - getPriorityWeight(b.priority);
  })[0];

  const filteredTasks = useMemo(() => {
    return [...tasks]
      .filter((task) => {
        if (taskStatusFilter === "open" && task.completed) return false;
        if (taskStatusFilter === "completed" && !task.completed) return false;
        if (taskStatusFilter === "overdue" && !isOverdue(task)) return false;
        if (taskStatusFilter === "today" && (!isToday(task.dueDate) || task.completed)) return false;
        if (taskCategoryFilter !== "all" && task.category !== taskCategoryFilter) return false;
        if (taskPriorityFilter !== "all" && task.priority !== taskPriorityFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (isOverdue(a) !== isOverdue(b)) return isOverdue(a) ? -1 : 1;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return getPriorityWeight(a.priority) - getPriorityWeight(b.priority);
      });
  }, [tasks, taskStatusFilter, taskCategoryFilter, taskPriorityFilter]);

  const filteredHistory = tasks.filter((task) => {
    if (historyFilter === "completed") return task.completed;
    if (historyFilter === "open") return !task.completed;
    return true;
  });

  const completedGoals = useMemo(
    () => goals.filter((goal) => goal.progress >= 100).length,
    [goals]
  );

  const categorySummary = useMemo(
    () =>
      categoryOptions
        .map((category) => ({
          category,
          count: tasks.filter((task) => task.category === category && !task.completed).length,
        }))
        .filter((item) => item.count > 0),
    [tasks]
  );

  const goalTaskStats = useMemo(() => {
    return goals.reduce<Record<number, { total: number; completed: number; suggestedProgress: number }>>((acc, goal) => {
      const linkedTasks = tasks.filter((task) => task.goalId === goal.id);
      const linkedCompletedTasks = linkedTasks.filter((task) => task.completed);

      acc[goal.id] = {
        total: linkedTasks.length,
        completed: linkedCompletedTasks.length,
        suggestedProgress: linkedTasks.length
          ? Math.round((linkedCompletedTasks.length / linkedTasks.length) * 100)
          : goal.progress,
      };

      return acc;
    }, {});
  }, [goals, tasks]);

  const weeklyTasks = useMemo(() => tasks.filter(isTaskInCurrentWeek), [tasks]);
  const weeklyCompletedTasks = weeklyTasks.filter((task) => task.completed).length;
  const weeklyOpenTasks = weeklyTasks.filter((task) => !task.completed).length;
  const weeklyOverdueTasks = weeklyTasks.filter(isOverdue).length;
  const weeklyCompletionRate = weeklyTasks.length
    ? Math.round((weeklyCompletedTasks / weeklyTasks.length) * 100)
    : 0;

  const weeklyCategoryReport = useMemo(
    () =>
      categoryOptions.map((category) => {
        const categoryTasks = weeklyTasks.filter((task) => task.category === category);
        const completed = categoryTasks.filter((task) => task.completed).length;
        return {
          id: category,
          label: categoryLabels[category],
          total: categoryTasks.length,
          completed,
          rate: categoryTasks.length ? Math.round((completed / categoryTasks.length) * 100) : 0,
        };
      }),
    [weeklyTasks]
  );

  const weeklyGoalReport = useMemo(
    () =>
      goals.map((goal) => {
        const linkedTasks = weeklyTasks.filter((task) => task.goalId === goal.id);
        const completed = linkedTasks.filter((task) => task.completed).length;
        return {
          id: goal.id,
          label: goal.title,
          total: linkedTasks.length,
          completed,
          rate: linkedTasks.length ? Math.round((completed / linkedTasks.length) * 100) : goal.progress,
        };
      }),
    [goals, weeklyTasks]
  );

  const getGoalTitle = (goalId?: number) => {
    if (!goalId) return "Sem meta";
    return goals.find((goal) => goal.id === goalId)?.title ?? "Meta removida";
  };

  const resetTaskForm = () => {
    setTaskText("");
    setTaskCategory("Estudo");
    setTaskPriority("Media");
    setTaskDueDate("");
    setTaskGoalId("");
    setEditingTaskId(null);
  };

  const resetGoalForm = () => {
    setGoalText("");
    setGoalProgress(0);
    setEditingGoalId(null);
  };

  const createTask = async (title: string, category: Category, priority: Priority, dueDate = "", goalId?: number) => {
    const normalizedTitle = title.trim();
    if (!normalizedTitle) return;

    const fallbackTask: Task = {
      id: Date.now(),
      title: normalizedTitle,
      category,
      priority,
      goalId,
      dueDate: dueDate || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    if (!currentUser?.id) {
      setTasks((current) => [fallbackTask, ...current]);
      return;
    }

    try {
      const { task } = await api.createTask(currentUser.id, fallbackTask, authToken ?? undefined);
      setTasks((current) => [task as Task, ...current]);
    } catch {
      setTasks((current) => [fallbackTask, ...current]);
    }
  };

  const submitTask = async () => {
    const title = taskText.trim();
    if (!title) return;

    if (editingTaskId) {
      const nextTask = {
        title,
        category: taskCategory,
        priority: taskPriority,
        goalId: taskGoalId ? Number(taskGoalId) : undefined,
        dueDate: taskDueDate || undefined,
      };

      if (currentUser?.id) {
        try {
          const { task } = await api.updateTask(currentUser.id, editingTaskId, nextTask, authToken ?? undefined);
          setTasks((current) =>
            current.map((item) => (item.id === editingTaskId ? (task as Task) : item))
          );
        } catch {
          setTasks((current) =>
            current.map((task) =>
              task.id === editingTaskId ? { ...task, ...nextTask } : task
            )
          );
        }
      } else {
        setTasks((current) =>
          current.map((task) =>
            task.id === editingTaskId ? { ...task, ...nextTask } : task
          )
        );
      }

      resetTaskForm();
      return;
    }

    await createTask(title, taskCategory, taskPriority, taskDueDate, taskGoalId ? Number(taskGoalId) : undefined);
    resetTaskForm();
  };

  const startEditingTask = (task: Task) => {
    setEditingTaskId(task.id);
    setTaskText(task.title);
    setTaskCategory(task.category);
    setTaskPriority(task.priority);
    setTaskDueDate(task.dueDate ?? "");
    setTaskGoalId(task.goalId ? String(task.goalId) : "");
  };

  const toggleTask = async (id: number) => {
    const existing = tasks.find((task) => task.id === id);
    if (!existing) return;

    const nextTask: Task = {
      ...existing,
      completed: !existing.completed,
      completedAt: existing.completed ? undefined : new Date().toISOString(),
    };

    if (currentUser?.id) {
      try {
        const { task } = await api.updateTask(currentUser.id, id, nextTask, authToken ?? undefined);
        setTasks((current) => current.map((item) => (item.id === id ? (task as Task) : item)));
        return;
      } catch {
        // fallback below
      }
    }

    setTasks((current) => current.map((task) => (task.id === id ? nextTask : task)));
  };

  const deleteTask = async (id: number) => {
    if (currentUser?.id) {
      try {
        await api.deleteTask(currentUser.id, id, authToken ?? undefined);
      } catch {
        // keep local fallback behavior
      }
    }

    setTasks((current) => current.filter((task) => task.id !== id));
    if (editingTaskId === id) resetTaskForm();
  };

  const submitGoal = async () => {
    const title = goalText.trim();
    if (!title) return;

    if (editingGoalId) {
      const nextGoal = { title, progress: goalProgress };

      if (currentUser?.id) {
        try {
          const { goal } = await api.updateGoal(currentUser.id, editingGoalId, nextGoal, authToken ?? undefined);
          setGoals((current) =>
            current.map((item) => (item.id === editingGoalId ? (goal as Goal) : item))
          );
        } catch {
          setGoals((current) =>
            current.map((goal) =>
              goal.id === editingGoalId ? { ...goal, ...nextGoal } : goal
            )
          );
        }
      } else {
        setGoals((current) =>
          current.map((goal) =>
            goal.id === editingGoalId ? { ...goal, ...nextGoal } : goal
          )
        );
      }

      resetGoalForm();
      return;
    }

    const fallbackGoal: Goal = {
      id: Date.now(),
      title,
      progress: goalProgress,
      createdAt: new Date().toISOString(),
    };

    if (currentUser?.id) {
      try {
        const { goal } = await api.createGoal(currentUser.id, fallbackGoal, authToken ?? undefined);
        setGoals((current) => [goal as Goal, ...current]);
      } catch {
        setGoals((current) => [fallbackGoal, ...current]);
      }
    } else {
      setGoals((current) => [fallbackGoal, ...current]);
    }

    resetGoalForm();
  };

  const startEditingGoal = (goal: Goal) => {
    setEditingGoalId(goal.id);
    setGoalText(goal.title);
    setGoalProgress(goal.progress);
  };

  const deleteGoal = async (id: number) => {
    if (currentUser?.id) {
      try {
        await api.deleteGoal(currentUser.id, id, authToken ?? undefined);
      } catch {
        // keep local fallback behavior
      }
    }

    setGoals((current) => current.filter((goal) => goal.id !== id));
    setTasks((current) =>
      current.map((task) =>
        task.goalId === id ? { ...task, goalId: undefined } : task
      )
    );
    if (editingGoalId === id) resetGoalForm();
    if (taskGoalId === String(id)) setTaskGoalId("");
  };

  const applySuggestedGoalProgress = async (goalId: number) => {
    const suggestedProgress = goalTaskStats[goalId]?.suggestedProgress ?? 0;
    const existing = goals.find((goal) => goal.id === goalId);

    if (currentUser?.id && existing) {
      try {
        const { goal } = await api.updateGoal(
          currentUser.id,
          goalId,
          {
            title: existing.title,
            progress: suggestedProgress,
          },
          authToken ?? undefined
        );
        setGoals((current) => current.map((item) => (item.id === goalId ? (goal as Goal) : item)));
        return;
      } catch {
        // fallback below
      }
    }

    setGoals((current) =>
      current.map((goal) =>
        goal.id === goalId ? { ...goal, progress: suggestedProgress } : goal
      )
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") submitTask();
  };

  const login = async () => {
    const username = authUsername.trim().toLowerCase();
    if (!username || !authPassword) {
      setAuthError("Informe usuario e senha.");
      return;
    }

    try {
      const { user, token } = await api.login(username, authPassword);
      const loggedUser: User = {
        id: user.id,
        username: user.username,
        password: authPassword,
        createdAt: user.createdAt,
      };

      setUsers((current) => {
        const others = current.filter((item) => item.username !== loggedUser.username);
        return [loggedUser, ...others];
      });
      setAuthToken(token);
      saveAuthToken(token);
      setCurrentUser(loggedUser);
      setAuthError("");
      setAuthPassword("");
      return;
    } catch {
      const existing = users.find((user) => user.username === username);
      if (!existing || existing.password !== authPassword) {
        setAuthError("Usuario ou senha invalidos.");
        return;
      }

      setCurrentUser(existing);
      setAuthError("");
      setAuthPassword("");
    }
  };

  const loginAsDemo = async () => {
    try {
      const { user, token } = await api.login(demoUser.username, demoUser.password);
      const loggedUser: User = {
        id: user.id,
        username: user.username,
        password: demoUser.password,
        createdAt: user.createdAt,
      };

      setUsers((current) => {
        const others = current.filter((item) => item.username !== loggedUser.username);
        return [loggedUser, ...others];
      });
      setAuthToken(token);
      saveAuthToken(token);
      setCurrentUser(loggedUser);
      setAuthUsername(loggedUser.username);
      setAuthPassword("");
      setAuthError("");
    } catch {
      setCurrentUser(demoUser);
      setAuthToken(null);
      clearAuthToken();
      setAuthUsername(demoUser.username);
      setAuthPassword("");
      setAuthError("");
    }
  };

  const signup = async () => {
    const username = authUsername.trim().toLowerCase();
    if (!username || !authPassword || !authConfirmPassword) {
      setAuthError("Preencha todos os campos.");
      return;
    }

    if (authPassword !== authConfirmPassword) {
      setAuthError("As senhas nao coincidem.");
      return;
    }

    if (users.some((user) => user.username === username)) {
      setAuthError("Este usuario ja existe.");
      return;
    }

    try {
      const { user, token } = await api.signup(username, authPassword);
      const newUser: User = {
        id: user.id,
        username: user.username,
        password: authPassword,
        createdAt: user.createdAt,
      };

      setUsers((current) => [...current, newUser]);
      setAuthToken(token);
      saveAuthToken(token);
      setCurrentUser(newUser);
      setAuthError("");
      setAuthPassword("");
      setAuthConfirmPassword("");
      return;
    } catch (error) {
      if (error instanceof Error && error.message.includes("exists")) {
        setAuthError("Este usuario ja existe.");
        return;
      }
    }

    const fallbackUser: User = {
      username,
      password: authPassword,
      createdAt: new Date().toISOString(),
    };

    setUsers((current) => [...current, fallbackUser]);
    setAuthToken(null);
    clearAuthToken();
    setCurrentUser(fallbackUser);
    setAuthError("");
    setAuthPassword("");
    setAuthConfirmPassword("");
  };

  const logout = () => {
    setCurrentUser(null);
    setAuthToken(null);
    clearAuthToken();
    setAuthMode("login");
    setAuthUsername("");
    setAuthPassword("");
    setAuthConfirmPassword("");
    setAuthError("");
    setRoute("dashboard");
  };

  const exportTasks = () => {
    const data = JSON.stringify({ user: currentUser?.username, exportedAt: new Date().toISOString(), tasks }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lifepilot-tasks.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const clearTasks = () => {
    if (!window.confirm("Limpar todas as tarefas salvas?")) return;
    setTasks(initialTasks);
    resetTaskForm();
  };

  const AuthView = () => (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-card-header">
          <div>
            <span className="eyebrow">LifePilot</span>
            <h1>{authMode === "login" ? "Acesse sua conta" : "Crie sua conta"}</h1>
          </div>
          <button className="theme-button" onClick={() => setDark((current) => !current)}>
            {dark ? "Claro" : "Escuro"}
          </button>
        </div>
        <p>
          {authMode === "login"
            ? "Entre para acessar seu painel e gerenciar suas tarefas."
            : "Cadastre-se para comecar a usar o LifePilot e organizar seu dia."}
        </p>

        {authMode === "login" ? (
          <div className="demo-login">
            Login demo: <strong>felipe</strong> / <strong>123456</strong>
            <button type="button" onClick={loginAsDemo}>
              Entrar como demo
            </button>
          </div>
        ) : null}

        {authError ? <div className="auth-error">{authError}</div> : null}

        <label className="auth-field">
          <span>Usuario</span>
          <input
            value={authUsername}
            onChange={(event) => setAuthUsername(event.target.value)}
            placeholder="Digite seu usuario"
          />
        </label>

        <label className="auth-field">
          <span>Senha</span>
          <div className="password-row">
            <input
              type={showPassword ? "text" : "password"}
              value={authPassword}
              onChange={(event) => setAuthPassword(event.target.value)}
              placeholder="Digite sua senha"
            />
            <button type="button" onClick={() => setShowPassword((current) => !current)}>
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </label>

        {authMode === "signup" ? (
          <label className="auth-field">
            <span>Confirme a senha</span>
            <input
              type="password"
              value={authConfirmPassword}
              onChange={(event) => setAuthConfirmPassword(event.target.value)}
              placeholder="Confirme sua senha"
            />
          </label>
        ) : null}

        <button className="primary-button" onClick={authMode === "login" ? login : signup}>
          {authMode === "login" ? "Entrar" : "Cadastrar"}
        </button>

        <div className="auth-switch">
          <span>{authMode === "login" ? "Ainda nao tem conta?" : "Ja possui conta?"}</span>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setAuthMode(authMode === "login" ? "signup" : "login");
              setAuthError("");
            }}
          >
            {authMode === "login" ? "Cadastre-se" : "Faca login"}
          </button>
        </div>
      </section>
    </main>
  );

  if (!currentUser) return <AuthView />;

  const userGreeting = currentUser.username;

  const DashboardView = () => (
    <>
      <section className="hero-card">
        <div className="hero-copy">
          <span className="eyebrow">LifePilot</span>
          <h1>
            {getGreeting()}, {userGreeting}
          </h1>
          <p>
            {nextFocus
              ? `Seu proximo foco e: ${nextFocus.title}.`
              : "Voce esta com a agenda limpa. Crie uma prioridade para manter o ritmo."}
          </p>
        </div>
        <div className="hero-highlights">
          <div>
            <strong>{pendingTasks}</strong>
            <span>pendentes</span>
          </div>
          <div>
            <strong>{todayTasks}</strong>
            <span>para hoje</span>
          </div>
          <div>
            <strong>{overdueTasks}</strong>
            <span>atrasadas</span>
          </div>
        </div>
      </section>

      <section className="quick-actions">
        <div className="section-heading">
          <h2>Atalhos inteligentes</h2>
          <span>Crie tarefas com um toque</span>
        </div>
        <div className="quick-list">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.title}
              type="button"
              onClick={() => createTask(suggestion.title, suggestion.category, suggestion.priority, suggestion.dueDate, suggestion.goalId)}
            >
              <strong>{suggestion.title}</strong>
              <span>
                {categoryLabels[suggestion.category]} - {priorityLabels[suggestion.priority]} - {getGoalTitle(suggestion.goalId)}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>{editingTaskId ? "Editar tarefa" : "Minha semana"}</h2>
              <span>
                {filteredTasks.length} de {totalTasks} tarefas exibidas
              </span>
            </div>
            <strong className="completion-pill">{completionRate}%</strong>
          </div>

          <div className="task-input-row">
            <input
              value={taskText}
              onChange={(event) => setTaskText(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Adicione uma nova tarefa"
            />
            <select value={taskCategory} onChange={(event) => setTaskCategory(event.target.value as Category)}>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {categoryLabels[category]}
                </option>
              ))}
            </select>
            <select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value as Priority)}>
              {priorityOptions.map((priority) => (
                <option key={priority} value={priority}>
                  {priorityLabels[priority]}
                </option>
              ))}
            </select>
            <input
              aria-label="Prazo"
              type="date"
              value={taskDueDate}
              onChange={(event) => setTaskDueDate(event.target.value)}
            />
            <select value={taskGoalId} onChange={(event) => setTaskGoalId(event.target.value)}>
              <option value="">Sem meta</option>
              {goals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
            </select>
            <button onClick={submitTask}>{editingTaskId ? "Salvar" : "Adicionar"}</button>
            {editingTaskId ? (
              <button className="cancel-edit-button" onClick={resetTaskForm}>
                Cancelar
              </button>
            ) : null}
          </div>

          <div className="task-filters">
            <div className="filter-group">
              {statusFilters.map((filter) => (
                <button
                  key={filter.value}
                  className={taskStatusFilter === filter.value ? "filter-button active" : "filter-button"}
                  onClick={() => setTaskStatusFilter(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div className="select-filters">
              <select value={taskCategoryFilter} onChange={(event) => setTaskCategoryFilter(event.target.value as "all" | Category)}>
                <option value="all">Todas as areas</option>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabels[category]}
                  </option>
                ))}
              </select>
              <select value={taskPriorityFilter} onChange={(event) => setTaskPriorityFilter(event.target.value as "all" | Priority)}>
                <option value="all">Todas as prioridades</option>
                {priorityOptions.map((priority) => (
                  <option key={priority} value={priority}>
                    {priorityLabels[priority]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ul className="task-list">
            {filteredTasks.map((task) => (
              <li key={task.id} className={task.completed ? "task-item done" : "task-item"}>
                <button className="task-main" onClick={() => toggleTask(task.id)}>
                  <span className={`status-dot ${getPriorityClass(task.priority)}`} />
                  <span>
                    <strong>{task.title}</strong>
                    <small>
                      {categoryLabels[task.category]} - {priorityLabels[task.priority]} - {formatDate(task.dueDate)}
                      {isOverdue(task) ? " - atrasada" : ""}
                    </small>
                    <small>Meta: {getGoalTitle(task.goalId)}</small>
                  </span>
                </button>
                <div className="task-meta">
                  <span>{task.completed ? "Concluida" : "Aberta"}</span>
                  <button onClick={() => startEditingTask(task)}>Editar</button>
                  <button onClick={() => deleteTask(task.id)}>Remover</button>
                </div>
              </li>
            ))}
          </ul>

          {!filteredTasks.length ? (
            <div className="empty-state">Nenhuma tarefa encontrada para os filtros atuais.</div>
          ) : null}
        </div>

        <aside className="side-stack">
          <div className="panel goals-panel">
            <div className="panel-header">
              <div>
                <h2>{editingGoalId ? "Editar meta" : "Metas"}</h2>
                <span>{goals.length} em andamento</span>
              </div>
            </div>
            <div className="goal-form">
              <input
                value={goalText}
                onChange={(event) => setGoalText(event.target.value)}
                placeholder="Nova meta"
              />
              <label>
                <span>{goalProgress}%</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={goalProgress}
                  onChange={(event) => setGoalProgress(Number(event.target.value))}
                />
              </label>
              <div className="goal-actions">
                <button onClick={submitGoal}>{editingGoalId ? "Salvar" : "Adicionar meta"}</button>
                {editingGoalId ? (
                  <button className="secondary-button" onClick={resetGoalForm}>
                    Cancelar
                  </button>
                ) : null}
              </div>
            </div>
            <div className="goal-list">
              {goals.map((goal) => (
                <div key={goal.id} className="goal-item">
                  <div>
                    <strong>{goal.title}</strong>
                    <span>{goal.progress}%</span>
                  </div>
                  <div className="goal-progress">
                    <div style={{ width: `${goal.progress}%` }} />
                  </div>
                  <div className="goal-stats">
                    <span>
                      {goalTaskStats[goal.id]?.completed ?? 0}/{goalTaskStats[goal.id]?.total ?? 0} tarefas concluidas
                    </span>
                    <span>Sugerido: {goalTaskStats[goal.id]?.suggestedProgress ?? goal.progress}%</span>
                  </div>
                  <div className="goal-item-actions">
                    <button onClick={() => startEditingGoal(goal)}>Editar</button>
                    <button onClick={() => applySuggestedGoalProgress(goal.id)}>Aplicar sugerido</button>
                    <button onClick={() => deleteGoal(goal.id)}>Remover</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Por area</h2>
                <span>Tarefas abertas</span>
              </div>
            </div>
            <div className="category-list">
              {categorySummary.length ? (
                categorySummary.map((item) => (
                  <div key={item.category}>
                    <span>{categoryLabels[item.category]}</span>
                    <strong>{item.count}</strong>
                  </div>
                ))
              ) : (
                <p className="muted-text">Nada aberto no momento.</p>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Resumo</h2>
                <span>Saude da semana</span>
              </div>
            </div>
            <div className="category-list">
              <div>
                <span>Prioridade alta</span>
                <strong>{highPriorityTasks}</strong>
              </div>
              <div>
                <span>Concluidas</span>
                <strong>{completedTasks}</strong>
              </div>
              <div>
                <span>Progresso</span>
                <strong>{completionRate}%</strong>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </>
  );

  const HistoryView = () => (
    <section className="history-page">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Historico</h2>
            <span>Dados de progresso</span>
          </div>
        </div>
        <div className="history-actions">
          <div className="filter-group">
            <button className={historyFilter === "all" ? "filter-button active" : "filter-button"} onClick={() => setHistoryFilter("all")}>
              Todas
            </button>
            <button className={historyFilter === "completed" ? "filter-button active" : "filter-button"} onClick={() => setHistoryFilter("completed")}>
              Concluidas
            </button>
            <button className={historyFilter === "open" ? "filter-button active" : "filter-button"} onClick={() => setHistoryFilter("open")}>
              Abertas
            </button>
          </div>
          <div className="history-actions-right">
            <button className="secondary-button" onClick={exportTasks}>
              Exportar JSON
            </button>
            <button className="secondary-button danger" onClick={clearTasks}>
              Resetar tarefas
            </button>
          </div>
        </div>
        <div className="history-summary">
          <div>
            <strong>{completedGoals}</strong>
            <span>metas completas</span>
          </div>
          <div>
            <strong>{completedTasks}</strong>
            <span>tarefas concluidas</span>
          </div>
          <div>
            <strong>{pendingTasks}</strong>
            <span>tarefas abertas</span>
          </div>
        </div>
        <div className="task-history">
          <h3>Ultimas tarefas</h3>
          <ul className="task-list">
            {filteredHistory.map((task) => (
              <li key={task.id} className={task.completed ? "task-item done" : "task-item"}>
                <div className="history-task">
                  <strong>{task.title}</strong>
                  <small>
                    {categoryLabels[task.category]} - criada em {formatDate(task.createdAt)} - prazo {formatDate(task.dueDate)}
                  </small>
                  <small>Meta: {getGoalTitle(task.goalId)}</small>
                </div>
                <div className="task-right">
                  <span>{task.completed ? "Concluida" : "Aberta"}</span>
                  {task.completedAt ? <small>{formatDate(task.completedAt)}</small> : null}
                </div>
              </li>
            ))}
          </ul>
          {!filteredHistory.length ? <div className="empty-state">Nenhuma tarefa encontrada para este filtro.</div> : null}
        </div>
      </div>
    </section>
  );

  const ReportView = () => (
    <section className="report-page">
      <div className="panel report-hero">
        <div>
          <span className="eyebrow">Relatorio semanal</span>
          <h2>Semana atual</h2>
          <p>
            Acompanhe o que avancou nesta semana e onde ainda vale colocar foco.
          </p>
        </div>
        <strong>{weeklyCompletionRate}%</strong>
      </div>

      <div className="report-summary">
        <div className="panel">
          <strong>{weeklyTasks.length}</strong>
          <span>tarefas na semana</span>
        </div>
        <div className="panel">
          <strong>{weeklyCompletedTasks}</strong>
          <span>concluidas</span>
        </div>
        <div className="panel">
          <strong>{weeklyOpenTasks}</strong>
          <span>abertas</span>
        </div>
        <div className="panel">
          <strong>{weeklyOverdueTasks}</strong>
          <span>atrasadas</span>
        </div>
      </div>

      <section className="report-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Por area</h2>
              <span>Conclusao semanal</span>
            </div>
          </div>
          <div className="report-bars">
            {weeklyCategoryReport.map((item) => (
              <div key={item.id} className="report-bar-item">
                <div>
                  <strong>{item.label}</strong>
                  <span>
                    {item.completed}/{item.total} concluidas
                  </span>
                </div>
                <div className="report-track">
                  <div style={{ width: `${item.rate}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Por meta</h2>
              <span>Tarefas vinculadas</span>
            </div>
          </div>
          <div className="report-bars">
            {weeklyGoalReport.map((item) => (
              <div key={item.id} className="report-bar-item">
                <div>
                  <strong>{item.label}</strong>
                  <span>
                    {item.completed}/{item.total} concluidas
                  </span>
                </div>
                <div className="report-track">
                  <div style={{ width: `${item.rate}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Prioridades abertas</h2>
            <span>Ordenadas por urgencia</span>
          </div>
        </div>
        <ul className="task-list">
          {weeklyTasks
            .filter((task) => !task.completed)
            .slice(0, 5)
            .map((task) => (
              <li key={task.id} className="task-item">
                <div className="history-task">
                  <strong>{task.title}</strong>
                  <small>
                    {categoryLabels[task.category]} - {priorityLabels[task.priority]} - prazo {formatDate(task.dueDate)}
                  </small>
                  <small>Meta: {getGoalTitle(task.goalId)}</small>
                </div>
                <div className="task-right">
                  <span>{isOverdue(task) ? "Atrasada" : "Aberta"}</span>
                </div>
              </li>
            ))}
        </ul>
        {!weeklyTasks.filter((task) => !task.completed).length ? (
          <div className="empty-state">Nenhuma prioridade aberta nesta semana.</div>
        ) : null}
      </div>
    </section>
  );

  return (
    <div>
      <header className="topbar">
        <div className="topbar-left">
          <span className="eyebrow">LifePilot</span>
        </div>
        <nav className="topbar-center" aria-label="Navegacao principal">
          <button className={route === "dashboard" ? "topnav-button active" : "topnav-button"} onClick={() => setRoute("dashboard")}>
            Dashboard
          </button>
          <button className={route === "history" ? "topnav-button active" : "topnav-button"} onClick={() => setRoute("history")}>
            Historico
          </button>
          <button className={route === "report" ? "topnav-button active" : "topnav-button"} onClick={() => setRoute("report")}>
            Relatorio
          </button>
        </nav>
        <div className="topbar-right">
          <span className="user-badge">{userGreeting}</span>
          <button className="secondary-button" onClick={logout}>
            Sair
          </button>
          <button className="theme-button" onClick={() => setDark((current) => !current)}>
            {dark ? "Claro" : "Escuro"}
          </button>
        </div>
      </header>
      <main className="app-shell">
        {route === "dashboard" ? <DashboardView /> : route === "history" ? <HistoryView /> : <ReportView />}
      </main>
    </div>
  );
}
