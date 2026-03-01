import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, Home } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background" dir="rtl">
      <Card className="w-full max-w-md mx-4 border-border bg-card">
        <CardContent className="pt-6 text-center">
          <div className="flex justify-center mb-4">
            <AlertCircle className="h-16 w-16 text-red-500" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">404</h1>
          <p className="text-muted-foreground mb-6">הדף שחיפשת לא נמצא</p>
          <Button
            onClick={() => setLocation("/")}
            className="gap-2"
            data-testid="button-home"
          >
            <Home className="h-4 w-4" />
            חזרה ללוח הבקרה
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
