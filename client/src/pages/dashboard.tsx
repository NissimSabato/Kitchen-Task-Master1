import { useState } from "react";
import { useTasks } from "@/hooks/use-tasks";
import { TaskCard } from "@/components/task-card";
import { TaskForm } from "@/components/task-form";
import { Button } from "@/components/ui/button";
import { PlusCircle, Utensils, ChefHat, Loader2, AlertCircle, Flame, CheckCircle2 } from "lucide-react";
import { type Task } from "@shared/schema";

export default function Dashboard() {
  const { data: tasks, isLoading, error } = useTasks();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const handleCreateNew = () => {
    setEditingTask(null);
    setFormOpen(true);
  };

  const handleEdit = (task: Task) => {
    setEditingTask(task);
    setFormOpen(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="relative">
          <ChefHat className="w-20 h-20 text-primary animate-bounce" />
          <Loader2 className="w-8 h-8 text-accent animate-spin absolute -bottom-2 -right-2" />
        </div>
        <h2 className="mt-6 text-2xl font-display text-muted-foreground">מרתיח מים... משלים הכנות...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
        <AlertCircle className="w-16 h-16 text-destructive mb-4" />
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">אוי לא, משהו נשרף!</h2>
        <p className="text-muted-foreground">לא הצלחנו לטעון את המשימות. נסה לרענן את העמוד.</p>
      </div>
    );
  }

  const todoTasks = tasks?.filter(t => t.status === 'todo') || [];
  const inProgressTasks = tasks?.filter(t => t.status === 'in-progress') || [];
  const doneTasks = tasks?.filter(t => t.status === 'done') || [];

  return (
    <div className="min-h-screen pb-20">
      {/* Header / Hero */}
      <header className="bg-white border-b-4 border-primary/10 shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-primary text-primary-foreground p-2.5 rounded-2xl shadow-lg shadow-primary/25">
              <Utensils className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-black text-foreground">סרוויס טיים!</h1>
              <p className="text-sm font-semibold text-muted-foreground hidden sm:block">מנהל משימות מטבח - שף מוד</p>
            </div>
          </div>
          <Button 
            size="lg"
            onClick={handleCreateNew}
            className="rounded-2xl font-bold text-lg shadow-xl shadow-primary/20 hover:-translate-y-1 transition-all"
          >
            <PlusCircle className="w-5 h-5 ms-2" /> משימה חדשה
          </Button>
        </div>
      </header>

      {/* Main Board */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {tasks?.length === 0 ? (
          <div className="text-center py-20 bg-card rounded-3xl border-2 border-dashed border-border mt-10">
            <ChefHat className="w-24 h-24 text-muted mx-auto mb-6" />
            <h2 className="text-3xl font-display font-bold text-foreground mb-3">המטבח ריק!</h2>
            <p className="text-lg text-muted-foreground mb-8">אין משימות כרגע. הגיע הזמן להתחיל לבשל.</p>
            <Button size="lg" onClick={handleCreateNew} className="rounded-2xl text-lg font-bold">
              צור משימה ראשונה
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-start">
            
            {/* Column: To Do */}
            <div className="bg-slate-100/50 dark:bg-slate-900/50 rounded-[2rem] p-4 lg:p-6 border border-border">
              <div className="flex items-center justify-between mb-6 px-2">
                <h2 className="text-xl font-display font-bold flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-slate-400 block" /> לביצוע
                </h2>
                <span className="bg-white dark:bg-black font-bold text-sm py-1 px-3 rounded-full shadow-sm">
                  {todoTasks.length}
                </span>
              </div>
              <div className="flex flex-col gap-4">
                {todoTasks.map(task => (
                  <TaskCard key={task.id} task={task} onEdit={handleEdit} />
                ))}
                {todoTasks.length === 0 && (
                  <p className="text-center text-muted-foreground text-sm py-8">אין משימות ממתינות</p>
                )}
              </div>
            </div>

            {/* Column: In Progress */}
            <div className="bg-orange-50/50 dark:bg-orange-950/20 rounded-[2rem] p-4 lg:p-6 border border-orange-200 dark:border-orange-900">
              <div className="flex items-center justify-between mb-6 px-2">
                <h2 className="text-xl font-display font-bold text-orange-700 dark:text-orange-400 flex items-center gap-2">
                  <Flame className="w-5 h-5 animate-pulse" /> על האש
                </h2>
                <span className="bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300 font-bold text-sm py-1 px-3 rounded-full">
                  {inProgressTasks.length}
                </span>
              </div>
              <div className="flex flex-col gap-4">
                {inProgressTasks.map(task => (
                  <TaskCard key={task.id} task={task} onEdit={handleEdit} />
                ))}
                {inProgressTasks.length === 0 && (
                  <p className="text-center text-orange-600/50 text-sm py-8">אף מחבת לא חמה כרגע</p>
                )}
              </div>
            </div>

            {/* Column: Done */}
            <div className="bg-green-50/50 dark:bg-green-950/20 rounded-[2rem] p-4 lg:p-6 border border-green-200 dark:border-green-900">
              <div className="flex items-center justify-between mb-6 px-2">
                <h2 className="text-xl font-display font-bold text-green-700 dark:text-green-400 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" /> מוכן!
                </h2>
                <span className="bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 font-bold text-sm py-1 px-3 rounded-full">
                  {doneTasks.length}
                </span>
              </div>
              <div className="flex flex-col gap-4">
                {doneTasks.map(task => (
                  <TaskCard key={task.id} task={task} onEdit={handleEdit} />
                ))}
                {doneTasks.length === 0 && (
                  <p className="text-center text-green-600/50 text-sm py-8">עוד לא סיימנו כלום</p>
                )}
              </div>
            </div>

          </div>
        )}
      </main>

      <TaskForm 
        open={formOpen} 
        onOpenChange={setFormOpen} 
        task={editingTask} 
      />
    </div>
  );
}
