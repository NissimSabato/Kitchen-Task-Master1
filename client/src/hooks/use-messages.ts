import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Message } from "@shared/schema";

export function useConversation(otherUserId: string | null) {
  return useQuery<Message[]>({
    queryKey: ["/api/messages", otherUserId],
    queryFn: async () => {
      const res = await fetch(`/api/messages/${otherUserId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!otherUserId,
    refetchInterval: 5000,
  });
}

export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { receiverId: string; text?: string; imageUrl?: string }) =>
      apiRequest("POST", "/api/messages", data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["/api/messages", vars.receiverId] });
    },
  });
}

export function useMarkRead(senderId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest("PUT", `/api/messages/${senderId}/read`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/messages"] });
      qc.invalidateQueries({ queryKey: ["/api/notifications"] });
    },
  });
}
