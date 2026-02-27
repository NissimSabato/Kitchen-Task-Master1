import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { TaskTemplate } from "@shared/schema";

export function useTemplates() {
  return useQuery<TaskTemplate[]>({ queryKey: ["/api/templates"] });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<TaskTemplate>) => apiRequest("POST", "/api/templates", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/templates"] }),
  });
}

export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/templates/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/templates"] }),
  });
}
