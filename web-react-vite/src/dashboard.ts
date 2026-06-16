export type Task = {
  id: number;
  title: string;
  category: string;
  priority: "Alta" | "Média" | "Baixa";
  completed: boolean;
};

export type Goal = {
  id: number;
  title: string;
  progress: number;
};

export const initialTasks: Task[] = [
  { id: 1, title: "Estudar React por 45 minutos", category: "Estudo", priority: "Alta", completed: false },
  { id: 2, title: "Revisar projeto FIAP", category: "Trabalho", priority: "Média", completed: false },
  { id: 3, title: "Pagar conta de telefone", category: "Financeiro", priority: "Alta", completed: false },
];

export const initialGoals: Goal[] = [
  { id: 1, title: "Aprender Java em 60 dias", progress: 32 },
  { id: 2, title: "Aumentar minha média de estudos para 1h/dia", progress: 56 },
];

export const quickActions = [
  "Organizar minha semana",
  "Criar plano de estudos",
  "Revisar prioridades",
];
