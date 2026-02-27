import { ChefHat, Flame, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Login() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-background p-4"
      dir="rtl"
    >
      <div className="w-full max-w-md space-y-8 text-center">
        {/* Logo */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-24 h-24 rounded-3xl bg-primary/20 border border-primary/30 flex items-center justify-center shadow-2xl">
              <ChefHat className="w-14 h-14 text-primary" />
            </div>
            <div className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shadow-lg">
              <Flame className="w-4 h-4 text-white" />
            </div>
          </div>
          <div>
            <h1 className="text-4xl font-black text-foreground tracking-tight">
              מטבח <span className="text-primary">PRO</span>
            </h1>
            <p className="text-muted-foreground mt-1 text-lg">מערכת ניהול מטבח חכמה</p>
          </div>
        </div>

        {/* Features */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "ניהול משימות", desc: "KDS בזמן אמת" },
            { label: "צ'אט פנימי", desc: "תקשורת צוות" },
            { label: "לוח מנהל", desc: "ניהול עובדים" },
          ].map((f) => (
            <Card key={f.label} className="p-3 bg-card border-card-border text-center">
              <div className="text-sm font-bold text-foreground">{f.label}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{f.desc}</div>
            </Card>
          ))}
        </div>

        {/* Login Button */}
        <Card className="p-8 bg-card border-card-border shadow-2xl">
          <h2 className="text-2xl font-bold text-foreground mb-2">ברוך הבא לסרוויס</h2>
          <p className="text-muted-foreground mb-6 text-sm">
            התחבר כדי להתחיל לנהל את המטבח שלך
          </p>
          <a href="/api/login" className="block">
            <Button
              size="lg"
              className="w-full text-lg font-bold py-6 rounded-xl"
              data-testid="button-login"
            >
              <ArrowLeft className="w-5 h-5 ms-2" />
              כניסה למערכת
            </Button>
          </a>
        </Card>

        <p className="text-xs text-muted-foreground">
          מופעל על ידי Replit Auth — התחבר עם Google, GitHub ועוד
        </p>
      </div>
    </div>
  );
}
