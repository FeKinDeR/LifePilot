const API_URL = "http://127.0.0.1:3333";

export type ApiUser = {
  id: number;
  username: string;
  createdAt: string;
};

export type ApiTask = {
  id: number;
  userId: number;
  title: string;
  category: string;
  priority: string;
  dueDate?: string;
  completed: boolean;
  createdAt?: string;
  completedAt?: string;
};

type RequestOptions = {
  method?: "GET" | "POST" | "PUT";
  token?: string;
  body?: unknown;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`API error ${response.status}`);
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

  listTasks(token: string) {
    return request<{ tasks: ApiTask[] }>("/tasks", { token });
  },

  createTask(token: string, title: string) {
    return request<{ task: ApiTask }>("/tasks", {
      method: "POST",
      token,
      body: {
        title,
        category: "Pessoal",
        priority: "Media",
      },
    });
  },

  updateTask(token: string, task: ApiTask) {
    return request<{ task: ApiTask }>(`/tasks/${task.id}`, {
      method: "PUT",
      token,
      body: task,
    });
  },
};
