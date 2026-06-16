import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiTask, ApiUser, api } from "./api";

type Task = ApiTask;

const fallbackTasks: Task[] = [];

export default function App() {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [token, setToken] = useState("");
  const [taskText, setTaskText] = useState("");
  const [tasks, setTasks] = useState<Task[]>(fallbackTasks);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Entre como demo para sincronizar com a API.");

  const completedCount = useMemo(
    () => tasks.filter((task) => task.completed).length,
    [tasks]
  );

  const loginDemo = async () => {
    setLoading(true);
    setStatusMessage("Conectando com a API...");

    try {
      const login = await api.login("felipe", "123456");
      const list = await api.listTasks(login.token);

      setUser(login.user);
      setToken(login.token);
      setTasks(list.tasks);
      setStatusMessage("Sincronizado com o backend.");
    } catch {
      setUser({ id: 0, username: "demo-local", createdAt: new Date().toISOString() });
      setToken("");
      setTasks(fallbackTasks);
      setStatusMessage("API indisponível. Usando modo local.");
    } finally {
      setLoading(false);
    }
  };

  const addTask = async () => {
    const title = taskText.trim();
    if (!title) return;

    if (!token) {
      setTasks((current) => [
        { id: Date.now(), userId: 0, title, category: "Pessoal", priority: "Media", completed: false },
        ...current,
      ]);
      setTaskText("");
      return;
    }

    try {
      const response = await api.createTask(token, title);
      setTasks((current) => [response.task, ...current]);
      setTaskText("");
      setStatusMessage("Tarefa criada na API.");
    } catch {
      setStatusMessage("Nao foi possivel criar na API.");
    }
  };

  const toggleTask = async (id: number) => {
    const currentTask = tasks.find((task) => task.id === id);
    if (!currentTask) return;

    const nextTask = {
      ...currentTask,
      completed: !currentTask.completed,
      completedAt: currentTask.completed ? undefined : new Date().toISOString(),
    };

    if (!token) {
      setTasks((current) => current.map((task) => (task.id === id ? nextTask : task)));
      return;
    }

    try {
      const response = await api.updateTask(token, nextTask);
      setTasks((current) => current.map((task) => (task.id === id ? response.task : task)));
      setStatusMessage("Tarefa atualizada na API.");
    } catch {
      setStatusMessage("Nao foi possivel atualizar na API.");
    }
  };

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>LifePilot</Text>
          <Text style={styles.title}>Planeje seu dia com foco</Text>
          <Text style={styles.subtitle}>
            Sincronize suas tarefas com o backend local e acompanhe o progresso.
          </Text>
          <Pressable style={styles.demoButton} onPress={loginDemo} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.demoButtonText}>
                {user ? `Conectado: ${user.username}` : "Entrar como demo"}
              </Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.statusText}>{statusMessage}</Text>

        <View style={styles.entrySection}>
          <TextInput
            style={styles.input}
            placeholder="Digite sua próxima tarefa"
            value={taskText}
            onChangeText={setTaskText}
            onSubmitEditing={addTask}
            returnKeyType="done"
          />
          <Pressable style={styles.addButton} onPress={addTask}>
            <Text style={styles.addButtonText}>Adicionar</Text>
          </Pressable>
        </View>

        <View style={styles.taskPanel}>
          <View style={styles.taskHeader}>
            <Text style={styles.sectionTitle}>Minhas tarefas</Text>
            <Text style={styles.taskSummary}>
              {tasks.length} • {completedCount} concluídas
            </Text>
          </View>

          <FlatList
            data={tasks}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.taskList}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                Entre como demo ou adicione uma tarefa local.
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                style={[
                  styles.taskItem,
                  item.completed && styles.taskItemCompleted,
                ]}
                onPress={() => toggleTask(item.id)}
              >
                <Text
                  style={[
                    styles.taskText,
                    item.completed && styles.taskTextCompleted,
                  ]}
                >
                  {item.title}
                </Text>
                <Text style={styles.taskStatus}>
                  {item.completed ? "Concluído" : "Aberto"} • {item.category}
                </Text>
              </Pressable>
            )}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#eef2ff",
  },
  container: {
    flex: 1,
    padding: 24,
  },
  hero: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: "#4338ca",
    marginBottom: 14,
  },
  eyebrow: {
    color: "#c7d2fe",
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  title: {
    color: "white",
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 8,
  },
  subtitle: {
    color: "#e0e7ff",
    fontSize: 16,
    lineHeight: 24,
  },
  demoButton: {
    marginTop: 16,
    backgroundColor: "#1f2937",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  demoButtonText: {
    color: "white",
    fontWeight: "700",
  },
  statusText: {
    color: "#475569",
    marginBottom: 14,
  },
  entrySection: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
  },
  input: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#c7d2fe",
    fontSize: 16,
  },
  addButton: {
    backgroundColor: "#3730a3",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: {
    color: "white",
    fontWeight: "700",
  },
  taskPanel: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 24,
    padding: 18,
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  taskHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  taskSummary: {
    color: "#64748b",
  },
  taskList: {
    gap: 10,
  },
  taskItem: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  taskItemCompleted: {
    backgroundColor: "#eef2ff",
    borderColor: "#c7dfe9",
  },
  taskText: {
    fontSize: 16,
    color: "#0f172a",
    marginBottom: 6,
  },
  taskTextCompleted: {
    textDecorationLine: "line-through",
    color: "#475569",
  },
  taskStatus: {
    color: "#475569",
    fontSize: 13,
  },
  emptyText: {
    color: "#64748b",
    fontSize: 15,
    paddingTop: 20,
  },
});
