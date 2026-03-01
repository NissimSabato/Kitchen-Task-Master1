import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "@/hooks/use-toast";

function playCrazyAlert() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const play = (freq: number, start: number, duration: number, vol = 0.4) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(vol, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };
    play(880, 0, 0.12);
    play(1100, 0.14, 0.12);
    play(880, 0.28, 0.12);
    play(1320, 0.42, 0.25);
  } catch (_) {}
}

export function useWebSocket() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const connect = useCallback(() => {
    if (!user?.id) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws?userId=${user.id}`);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        switch (msg.type) {
          case "task_created":
            qc.invalidateQueries({ queryKey: ["/api/tasks"] });
            if (msg.priority === "crazy") playCrazyAlert();
            break;
          case "task_updated":
          case "task_deleted":
            qc.invalidateQueries({ queryKey: ["/api/tasks"] });
            qc.invalidateQueries({ queryKey: ["/api/orders"] });
            break;
          case "new_message":
            qc.invalidateQueries({ queryKey: ["/api/messages"] });
            qc.invalidateQueries({ queryKey: ["/api/messages/unread-all"] });
            qc.invalidateQueries({ queryKey: ["/api/notifications"] });
            break;
          case "notification":
            qc.invalidateQueries({ queryKey: ["/api/notifications"] });
            break;
          case "user_approved":
          case "user_rejected":
            qc.invalidateQueries({ queryKey: ["/api/auth/user"] });
            qc.invalidateQueries({ queryKey: ["/api/users"] });
            break;
          case "user_online":
          case "user_offline":
          case "user_updated":
          case "user_deleted":
            qc.invalidateQueries({ queryKey: ["/api/users"] });
            break;
          case "order_created":
          case "order_updated":
          case "order_deleted":
            qc.invalidateQueries({ queryKey: ["/api/orders"] });
            qc.invalidateQueries({ queryKey: ["/api/pos/orders"] });
            break;
          case "menu_updated":
            qc.invalidateQueries({ queryKey: ["/api/menu/categories"] });
            qc.invalidateQueries({ queryKey: ["/api/menu/items"] });
            break;
          case "inventory_updated":
            qc.invalidateQueries({ queryKey: ["/api/inventory"] });
            qc.invalidateQueries({ queryKey: ["/api/inventory/transactions"] });
            break;
          case "shifts_updated":
            qc.invalidateQueries({ queryKey: ["/api/shifts"] });
            break;
          case "attendance_updated":
            qc.invalidateQueries({ queryKey: ["/api/attendance"] });
            break;
          case "pos_updated":
            qc.invalidateQueries({ queryKey: ["/api/pos/orders"] });
            break;
          case "kitchen_ready":
            qc.invalidateQueries({ queryKey: ["/api/orders"] });
            window.dispatchEvent(new CustomEvent("kitchen-ready", {
              detail: { orderId: msg.orderId, tableNumber: msg.tableNumber }
            }));
            break;
          case "waiter_called":
            qc.invalidateQueries({ queryKey: ["/api/orders"] });
            window.dispatchEvent(new CustomEvent("waiter-called", {
              detail: { orderId: msg.orderId, tableNumber: msg.tableNumber }
            }));
            break;
          case "maintenance_updated":
            qc.invalidateQueries({ queryKey: ["/api/maintenance"] });
            break;
          case "order_item_updated":
            qc.invalidateQueries({ queryKey: ["/api/orders"] });
            break;
          case "broadcast":
            toast({
              title: "📢 הודעה מהמנהל",
              description: msg.text || msg.message || "",
              duration: 8000,
            });
            break;
          case "announcement":
            toast({
              title: msg.title || "הכרזה",
              description: msg.body || msg.message || "",
              duration: 10000,
            });
            break;
          case "camera_alert":
            toast({
              title: "🚨 התראת מצלמה",
              description: msg.alerts?.[0]?.description || msg.message || "נזהה אירוע חשוד",
              variant: "destructive",
              duration: 10000,
            });
            qc.invalidateQueries({ queryKey: ["/api/cameras/alerts"] });
            break;
        }
      } catch (_) {}
    };

    ws.onopen = () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (pingRef.current) clearInterval(pingRef.current);
      pingRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 30000);
    };

    ws.onclose = () => {
      if (pingRef.current) clearInterval(pingRef.current);
      reconnectRef.current = setTimeout(connect, 3000);
    };

    wsRef.current = ws;
  }, [user?.id, qc]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (pingRef.current) clearInterval(pingRef.current);
      wsRef.current?.close();
    };
  }, [connect]);
}
