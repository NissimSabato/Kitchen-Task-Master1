import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Task } from "@shared/schema";

export function useTasks() {
  return useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    queryFn: async () => {
      const res = await fetch("/api/tasks", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch tasks");
      return res.json();
    },
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: Partial<Task>) => {
      const res = await apiRequest("POST", "/api/tasks", data);
      return res.json() as Promise<Task>;
    },
    onSuccess: (data: Task) => {
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: `משימה נוספה למטבח!`, description: `"${data.title}" מחכה לביצוע.` });
    },
    onError: () => {
      toast({ title: "אופס, משהו נשרף", variant: "destructive" });
    },
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...updates }: Partial<Task> & { id: number }) =>
      apiRequest("PUT", `/api/tasks/${id}`, updates),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/tasks/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "המשימה נמחקה" });
    },
  });
}
