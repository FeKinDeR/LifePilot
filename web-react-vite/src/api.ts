const API_URL = "http://127.0.0.1:3333";

export type ApiUser = {
  id: number;
  username: string;
  createdAt: string;
};

export type ApiTask = {
  id: number;
  userId: number;
  goalId?: number;
  title: string;
  category: string;
  priority: string;
  dueDate?: string;
  completed: boolean;
  createdAt?: string;
  completedAt?: string;
};

export type ApiGoal = {
  id: number;
  userId: number;
  title: string;
  progress: number;
  createdAt?: string;
};

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  userId?: number;
  token?: string;
  body?: unknown;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.userId ? { "x-user-id": String(options.userId) } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    let message = `API error ${response.status}`;
    try {
      const data = (await response.json()) as { error?: string };
      message = data.error ?? message;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  login(username: string, password: string) {
    return request<{ user: ApiUser; token: string }>("/auth/login", {
      method: "POST",
      body: { username, password },
    });
  },

  signup(username: string, password: string) {
    return request<{ user: ApiUser; token: string }>("/auth/signup", {
      method: "POST",
      body: { username, password },
    });
  },

  listTasks(userId: number, token?: string) {
    return request<{ tasks: ApiTask[] }>("/tasks", { userId, token });
  },

  createTask(userId: number, task: Partial<ApiTask>, token?: string) {
    return request<{ task: ApiTask }>("/tasks", {
      method: "POST",
      userId,
      token,
      body: task,
    });
  },

  updateTask(userId: number, id: number, task: Partial<ApiTask>, token?: string) {
    return request<{ task: ApiTask }>(`/tasks/${id}`, {
      method: "PUT",
      userId,
      token,
      body: task,
    });
  },

  deleteTask(userId: number, id: number, token?: string) {
    return request<void>(`/tasks/${id}`, {
      method: "DELETE",
      userId,
      token,
    });
  },

  listGoals(userId: number, token?: string) {
    return request<{ goals: ApiGoal[] }>("/goals", { userId, token });
  },

  createGoal(userId: number, goal: Partial<ApiGoal>, token?: string) {
    return request<{ goal: ApiGoal }>("/goals", {
      method: "POST",
      userId,
      token,
      body: goal,
    });
  },

  updateGoal(userId: number, id: number, goal: Partial<ApiGoal>, token?: string) {
    return request<{ goal: ApiGoal }>(`/goals/${id}`, {
      method: "PUT",
      userId,
      token,
      body: goal,
    });
  },

  deleteGoal(userId: number, id: number, token?: string) {
    return request<void>(`/goals/${id}`, {
      method: "DELETE",
      userId,
      token,
    });
  },
};
