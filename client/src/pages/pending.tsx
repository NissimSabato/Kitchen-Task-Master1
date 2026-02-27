import { useState, useEffect } from "react";
import { Flame, Clock, LogOut, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import type { User } from "@shared/schema";

export default function PendingApproval({ rejected = false }: { rejected?: boolean }) {
  const { logout } = useAuth();
  const [dots, setDots] = useState(".");

  // Poll for approval status change
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/user"],
    refetchInterval: 5000,
  });

  // If user got approved, reload the page
  useEffect(() => {
    if (user?.approvalStatus === "approved") {
      window.location.reload();
    }
  }, [user?.approvalStatus]);

  // Animated dots
  useEffect(() => {
    if (rejected) return;
    const interval = setInterval(() => {
      setDots((d) => (d.length >= 3 ? "." : d + "."));
    }, 600);
    return () => clearInterval(interval);
  }, [rejected]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background" dir="rtl">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm px-6 flex flex-col items-center gap-8 text-center">
        {/* Logo */}
        <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-primary/30 shadow-xl shadow-primary/10">
          <img src="/luciana-icon.png" alt="Luciana Kitchen" className="w-full h-full object-cover" />
        </div>

        {/* Status icon */}
        <div className={`w-16 h-16 rounded-full flex items-center justify-center border-2 ${
          rejected
            ? "border-destructive/40 bg-destructive/10"
            : "border-primary/30 bg-primary/10"
        }`}>
          {rejected
            ? <LogOut className="w-8 h-8 text-destructive" />
            : <Clock className="w-8 h-8 text-primary animate-pulse" />
          }
        </div>

        {/* Text */}
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-foreground">
            {rejected ? "הגישה נדחתה" : "ממתין לאישור"}
          </h1>
          {rejected ? (
            <p className="text-muted-foreground text-sm leading-relaxed">
              בקשת הגישה שלך נדחתה.<br />
              צור קשר עם מנהל המערכת למידע נוסף.
            </p>
          ) : (
            <p className="text-muted-foreground text-sm leading-relaxed">
              נרשמת בהצלחה! המנהל קיבל הודעה ויאשר את גישתך בקרוב.<br />
              הדף יתרענן אוטומטית{dots}
            </p>
          )}
        </div>

        {/* Status indicator (only for pending) */}
        {!rejected && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-sm text-primary font-medium">בקשה שנשלחה למנהל</span>
          </div>
        )}

        <Button
          variant="outline"
          onClick={() => logout()}
          className="border-border text-muted-foreground"
          data-testid="button-logout-pending"
        >
          <LogOut className="w-4 h-4 ml-2" />
          התנתק
        </Button>
      </div>
    </div>
  );
}
