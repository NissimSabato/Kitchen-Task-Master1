import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Order, OrderItem } from "@shared/schema";

export type OrderWithItems = Order & { items: OrderItem[] };

export function useOrders() {
  return useQuery<OrderWithItems[]>({ queryKey: ["/api/orders"] });
}

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/orders", data).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/orders"] }),
  });
}

export function useUpdateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) => apiRequest("PUT", `/api/orders/${id}`, data).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/orders"] }),
  });
}

export function useDeleteOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/orders/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/orders"] }),
  });
}

export function useSendToKitchen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: number) =>
      apiRequest("POST", `/api/orders/${orderId}/send-to-kitchen`).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/orders"] });
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });
}
