import { Flame } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Login() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background" dir="rtl">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm px-6 flex flex-col items-center gap-8 text-center">

        {/* Logo block */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-28 h-28 rounded-3xl overflow-hidden border-2 border-primary/30 shadow-2xl shadow-primary/20">
              <img src="/luciana-icon.png" alt="Luciana Kitchen" className="w-full h-full object-cover" />
            </div>
            <div className="absolute -bottom-2 -left-2 w-8 h-8 rounded-full bg-primary flex items-center justify-center shadow-lg border-2 border-background">
              <Flame className="w-4 h-4 text-primary-foreground" />
            </div>
          </div>

          <div>
            <h1 className="text-4xl font-black text-foreground tracking-tight leading-tight">
              Luciana
            </h1>
            <p className="text-primary font-bold text-lg tracking-widest uppercase mt-0.5">
              Kitchen
            </p>
            <p className="text-muted-foreground text-sm mt-3 leading-relaxed">
              מערכת ניהול מטבח מקצועית<br />לניהול משימות, הזמנות וצוות
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="w-16 h-px bg-primary/30" />

        {/* Welcome + CTA */}
        <div className="w-full space-y-4">
          <div>
            <h2 className="text-xl font-bold text-foreground">ברוכים הבאים לסרוויס</h2>
            <p className="text-muted-foreground text-sm mt-1">התחבר כדי להתחיל</p>
          </div>

          <a href="/api/login" className="block">
            <Button
              size="lg"
              className="w-full text-base font-bold py-6 rounded-2xl shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90 transition-all"
              data-testid="button-login"
            >
              <Flame className="w-5 h-5 ms-2" />
              כניסה למערכת
            </Button>
          </a>
        </div>

        {/* Features row */}
        <div className="flex items-center gap-5 text-xs text-muted-foreground/70">
          {["KDS בזמן אמת", "צ'אט פנימי", "לוח מנהל"].map((f, i) => (
            <span key={f} className="flex items-center gap-1">
              {i > 0 && <span className="w-1 h-1 rounded-full bg-muted-foreground/30 -mr-2" />}
              {f}
            </span>
          ))}
        </div>

        <p className="text-[11px] text-muted-foreground/50">
          מופעל על ידי Replit Auth
        </p>
      </div>
    </div>
  );
}
