import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { insertTaskSchema, type Task } from "@shared/schema";
import { useCreateTask, useUpdateTask } from "@/hooks/use-tasks";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ChefHat, PocketKnife, Sparkles, UtensilsCrossed, Flame } from "lucide-react";

// Extended schema for form with coercion
const formSchema = insertTaskSchema.extend({
  timeEstimate: z.coerce.number().min(1, "חייב להיות לפחות דקה אחת").optional().or(z.literal("").transform(() => undefined)),
});

type FormData = z.infer<typeof formSchema>;

interface TaskFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
}

export function TaskForm({ open, onOpenChange, task }: TaskFormProps) {
  const isEditing = !!task;
  const createMutation = useCreateTask();
  const updateMutation = useUpdateTask();
  
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      category: "prep",
      timeEstimate: undefined,
    },
  });

  useEffect(() => {
    if (task && open) {
      form.reset({
        title: task.title,
        description: task.description || "",
        status: task.status,
        priority: task.priority,
        category: task.category,
        timeEstimate: task.timeEstimate || undefined,
      });
    } else if (!open) {
      form.reset();
    }
  }, [task, open, form]);

  const onSubmit = (data: FormData) => {
    if (isEditing && task) {
      updateMutation.mutate(
        { id: task.id, ...data },
        { onSuccess: () => onOpenChange(false) }
      );
    } else {
      createMutation.mutate(data, { onSuccess: () => onOpenChange(false) });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] border-4 border-primary/20 rounded-3xl p-6">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-3xl font-display text-primary flex items-center gap-2">
            {isEditing ? (
              <>עריכת מתכון (משימה) <UtensilsCrossed className="w-6 h-6" /></>
            ) : (
              <>משימה חדשה למטבח <ChefHat className="w-6 h-6" /></>
            )}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-lg font-semibold">מה מבשלים היום?</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="לדוגמה: לחתוך את הבצל דק דק..." 
                      className="text-lg h-12 rounded-xl bg-background border-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-semibold">הוראות הכנה (אופציונלי)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="פרטים נוספים, הערות מיוחדות לשף..." 
                      className="resize-none rounded-xl bg-background border-2"
                      {...field} 
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-semibold">סוג עבודה</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 rounded-xl border-2">
                          <SelectValue placeholder="בחר קטגוריה" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="prep"><span className="flex items-center gap-2"><PocketKnife className="w-4 h-4 text-orange-500" /> הכנות (Prep)</span></SelectItem>
                        <SelectItem value="cook"><span className="flex items-center gap-2"><Flame className="w-4 h-4 text-red-500" /> בישול (Cook)</span></SelectItem>
                        <SelectItem value="clean"><span className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-blue-400" /> ניקיון (Clean)</span></SelectItem>
                        <SelectItem value="other"><span className="flex items-center gap-2"><ChefHat className="w-4 h-4 text-gray-500" /> אחר (Other)</span></SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-semibold">רמת לחץ</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 rounded-xl border-2">
                          <SelectValue placeholder="בחר עדיפות" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">נמוך (Chill)</SelectItem>
                        <SelectItem value="medium">רגיל (Standard)</SelectItem>
                        <SelectItem value="high">גבוה (Rush!)</SelectItem>
                        <SelectItem value="crazy"><span className="text-red-500 font-bold">מטורף! (Service!!) 🚨</span></SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-semibold">סטטוס</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 rounded-xl border-2">
                          <SelectValue placeholder="בחר סטטוס" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="todo">לביצוע</SelectItem>
                        <SelectItem value="in-progress">על האש 🔥</SelectItem>
                        <SelectItem value="done">מוכן! ✅</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="timeEstimate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-semibold">זמן מוערך (דקות)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="15" 
                        className="h-12 rounded-xl bg-background border-2"
                        {...field} 
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Button 
              type="submit" 
              className="w-full h-14 text-xl font-bold rounded-xl shadow-lg shadow-primary/30 hover:-translate-y-1 transition-transform"
              disabled={isPending}
            >
              {isPending && <Loader2 className="w-5 h-5 me-2 animate-spin" />}
              {isEditing ? "עדכן משימה" : "שגר למטבח! 🚀"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
