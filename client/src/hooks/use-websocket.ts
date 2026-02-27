import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

export function useWebSocket() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (!user?.id) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws?userId=${user.id}`);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        switch (msg.type) {
          case "task_created":
          case "task_updated":
          case "task_deleted":
            qc.invalidateQueries({ queryKey: ["/api/tasks"] });
            break;
          case "new_message":
            qc.invalidateQueries({ queryKey: ["/api/messages"] });
            qc.invalidateQueries({ queryKey: ["/api/notifications"] });
            break;
          case "notification":
            qc.invalidateQueries({ queryKey: ["/api/notifications"] });
            break;
          case "user_online":
          case "user_offline":
          case "user_updated":
          case "user_deleted":
            qc.invalidateQueries({ queryKey: ["/api/users"] });
            break;
        }
      } catch (_) {}
    };

    ws.onopen = () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
    };

    ws.onclose = () => {
      reconnectRef.current = setTimeout(connect, 3000);
    };

    wsRef.current = ws;
  }, [user?.id, qc]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);
}
