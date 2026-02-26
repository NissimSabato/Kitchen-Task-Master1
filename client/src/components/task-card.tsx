import { type Task } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useUpdateTask, useDeleteTask } from "@/hooks/use-tasks";
import { 
  PocketKnife, Flame, Sparkles, ChefHat, 
  Clock, Trash2, Edit2, CheckCircle2, PlayCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
}

const CATEGORY_CONFIG = {
  prep: { icon: PocketKnife, color: "text-orange-500", bg: "bg-orange-500/10", label: "הכנות" },
  cook: { icon: Flame, color: "text-red-500", bg: "bg-red-500/10", label: "בישול" },
  clean: { icon: Sparkles, color: "text-blue-500", bg: "bg-blue-500/10", label: "ניקיון" },
  other: { icon: ChefHat, color: "text-gray-500", bg: "bg-gray-500/10", label: "אחר" },
};

const PRIORITY_CONFIG = {
  low: { label: "רגוע", variant: "muted" as const },
  medium: { label: "רגיל", variant: "secondary" as const },
  high: { label: "דחוף!", variant: "destructive" as const },
  crazy: { label: "שירות!!!", variant: "crazy" as const }, // Custom variant in badge.tsx
};

export function TaskCard({ task, onEdit }: TaskCardProps) {
  const updateMutation = useUpdateTask();
  const deleteMutation = useDeleteTask();

  const conf = CATEGORY_CONFIG[task.category as keyof typeof CATEGORY_CONFIG] || CATEGORY_CONFIG.other;
  const Icon = conf.icon;
  const priorityConf = PRIORITY_CONFIG[task.priority as keyof typeof PRIORITY_CONFIG] || PRIORITY_CONFIG.medium;
  const isCrazy = task.priority === 'crazy';
  const isDone = task.status === 'done';

  const handleStatusChange = (newStatus: string) => {
    updateMutation.mutate({ id: task.id, status: newStatus });
  };

  return (
    <div className={cn(
      "group relative overflow-hidden rounded-3xl border-2 transition-all duration-300 animate-pop",
      isDone ? "bg-muted/50 border-muted opacity-75" : "bg-card border-border hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10",
      isCrazy && !isDone && "border-red-400 border-4 shadow-lg shadow-red-500/20"
    )}>
      {/* Decorative Top Bar based on category */}
      <div className={cn("h-2 w-full", `bg-${conf.color.split('-')[1]}-500`)} />
      
      <div className="p-5">
        <div className="flex justify-between items-start mb-3">
          <div className="flex gap-2 items-center">
            <div className={cn("p-2 rounded-xl", conf.bg)}>
              <Icon className={cn("w-5 h-5", conf.color)} />
            </div>
            <Badge variant={priorityConf.variant} className={cn(isCrazy && !isDone && "animate-wiggle")}>
              {priorityConf.label}
            </Badge>
          </div>
          
          {/* Quick Actions (Hover to reveal) */}
          <div className="flex opacity-0 group-hover:opacity-100 transition-opacity gap-1 rtl:flex-row-reverse">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={() => onEdit(task)}>
              <Edit2 className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => {
              if (confirm("בטוח שרוצה לזרוק את המשימה הזו לפח?")) {
                deleteMutation.mutate(task.id);
              }
            }}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <h3 className={cn(
          "text-xl font-display font-bold mb-2", 
          isDone && "line-through text-muted-foreground",
          isCrazy && !isDone && "text-red-600 animate-fire"
        )}>
          {task.title}
        </h3>
        
        {task.description && (
          <p className="text-muted-foreground text-sm mb-4 line-clamp-2 leading-relaxed">
            {task.description}
          </p>
        )}

        <div className="flex items-center justify-between mt-auto pt-4 border-t border-border/50">
          <div className="flex items-center text-sm font-medium text-muted-foreground">
            <Clock className="w-4 h-4 ms-1" />
            {task.timeEstimate ? `${task.timeEstimate} דק'` : '--'}
          </div>

          {/* Workflow Buttons */}
          <div className="flex gap-2">
            {task.status === 'todo' && (
              <Button 
                size="sm" 
                variant="secondary" 
                className="rounded-xl font-bold"
                onClick={() => handleStatusChange('in-progress')}
                disabled={updateMutation.isPending}
              >
                <PlayCircle className="w-4 h-4 ms-1" /> התחל
              </Button>
            )}
            
            {task.status === 'in-progress' && (
              <Button 
                size="sm" 
                className="bg-green-500 hover:bg-green-600 text-white rounded-xl font-bold shadow-lg shadow-green-500/30 animate-pulse"
                onClick={() => handleStatusChange('done')}
                disabled={updateMutation.isPending}
              >
                <CheckCircle2 className="w-4 h-4 ms-1" /> סיימתי!
              </Button>
            )}

            {task.status === 'done' && (
              <Button 
                size="sm" 
                variant="outline" 
                className="rounded-xl"
                onClick={() => handleStatusChange('todo')}
                disabled={updateMutation.isPending}
              >
                החזר לביצוע
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
