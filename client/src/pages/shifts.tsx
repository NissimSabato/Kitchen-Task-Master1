import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useUsers } from "@/hooks/use-users";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format, startOfWeek, endOfWeek, addDays, subDays, isSameDay, parseISO } from "date-fns";
import { he } from "date-fns/locale";
import {
  Calendar as CalendarIcon,
  ChevronRight,
  ChevronLeft,
  Plus,
  Clock,
  UserCheck,
  Trash2,
  AlertCircle,
  Play,
  Square,
  History,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertShiftSchema, type Shift, type Attendance, type User } from "@shared/schema";
import { z } from "zod";

// --- Helpers ---

function formatDuration(clockIn: string | Date | null, clockOut: string | Date | null) {
  if (!clockIn || !clockOut) return "—";
  const start = new Date(clockIn).getTime();
  const end = new Date(clockOut).getTime();
  const diffMinutes = Math.floor((end - start) / 1000 / 60);
  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;
  return `${hours}ש ${minutes}ד`;
}

function getDisplayName(u: User) {
  if (u.firstName || u.lastName) return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return u.email ?? "משתמש";
}

// --- Components ---

export default function ShiftsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { toast } = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());

  // Data fetching
  const { data: shifts = [], isLoading: isLoadingShifts } = useQuery<Shift[]>({
    queryKey: ["/api/shifts"],
  });

  const { data: users = [] } = useUsers();

  const { data: attendance = [], isLoading: isLoadingAttendance } = useQuery<Attendance[]>({
    queryKey: ["/api/attendance"],
  });

  // Calculate current week
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // Mutations
  const createShiftMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/shifts", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
      toast({ title: "משמרת נוספה בהצלחה" });
    },
    onError: (err: Error) => toast({ title: "שגיאה ביצירת משמרת", description: err.message, variant: "destructive" }),
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/shifts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
      toast({ title: "משמרת נמחקה" });
    },
  });

  const clockInMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/attendance/clock-in", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      toast({ title: "נכנסת לעבודה! בהצלחה במשמרת" });
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/attendance/clock-out", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      toast({ title: "יצאת מהעבודה. להתראות!" });
    },
  });

  // Today's attendance for current user
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const myTodayAttendance = attendance.find(a => a.userId === user?.id && a.date === todayStr);

  return (
    <div className="h-full overflow-y-auto container mx-auto p-4 max-w-7xl" dir="rtl">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-black text-foreground">משמרות ונוכחות</h1>
          <p className="text-muted-foreground">ניהול סידור עבודה ודיווח שעות</p>
        </div>
      </header>

      <Tabs defaultValue="schedule" className="space-y-4">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="schedule" className="gap-2" data-testid="tab-schedule">
            <CalendarIcon className="w-4 h-4" />
            סידור עבודה
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-2" data-testid="tab-attendance">
            <UserCheck className="w-4 h-4" />
            נוכחות
          </TabsTrigger>
        </TabsList>

        <TabsContent value="schedule" className="space-y-4">
          <Card className="bg-card border-card-border">
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setCurrentDate(subDays(currentDate, 7))}
                  data-testid="button-prev-week"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <div className="text-sm font-bold min-w-[150px] text-center">
                  {format(weekStart, "d בMMMM", { locale: he })} - {format(weekEnd, "d בMMMM yyyy", { locale: he })}
                </div>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setCurrentDate(addDays(currentDate, 7))}
                  data-testid="button-next-week"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentDate(new Date())}
                  className="text-xs"
                >
                  היום
                </Button>
              </div>

              {isAdmin && (
                <AddShiftDialog users={users} onAdd={(data) => createShiftMutation.mutate(data)} isPending={createShiftMutation.isPending} />
              )}
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table className="border-collapse">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b">
                      <TableHead className="w-[150px] text-right font-bold">עובד</TableHead>
                      {weekDays.map((day) => (
                        <TableHead key={day.toString()} className="text-center font-bold">
                          <div className="text-xs text-muted-foreground">{format(day, "EEEE", { locale: he })}</div>
                          <div>{format(day, "d.M")}</div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id} className="border-b">
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span className="text-sm">{getDisplayName(u)}</span>
                          </div>
                        </TableCell>
                        {weekDays.map((day) => {
                          const dateStr = format(day, "yyyy-MM-dd");
                          const dayShifts = shifts.filter((s) => s.userId === u.id && s.date === dateStr);
                          return (
                            <TableCell key={dateStr} className="p-2 align-top">
                              <div className="flex flex-col gap-1 min-h-[60px]">
                                {dayShifts.map((s) => (
                                  <div
                                    key={s.id}
                                    className="group relative bg-primary/10 border border-primary/20 rounded px-2 py-1 text-[10px] flex flex-col items-center"
                                    data-testid={`shift-pill-${s.id}`}
                                  >
                                    <span className="font-bold text-primary">{s.startTime} - {s.endTime}</span>
                                    {s.role && <span className="text-muted-foreground scale-90">{s.role}</span>}
                                    {isAdmin && (
                                      <button
                                        onClick={() => deleteShiftMutation.mutate(s.id)}
                                        className="absolute -top-1 -left-1 opacity-0 group-hover:opacity-100 bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex items-center justify-center transition-opacity"
                                        data-testid={`button-delete-shift-${s.id}`}
                                      >
                                        <Trash2 className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Clock-in/out section */}
            <Card className="bg-card border-card-border overflow-hidden lg:col-span-1">
              <CardHeader className="bg-muted/30 pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  נוכחות להיום
                </CardTitle>
                <CardDescription>
                  {format(new Date(), "EEEE, d בMMMM", { locale: he })}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-6 gap-6">
                  <div className="text-center">
                    <div className="text-4xl font-black mb-1 tabular-nums">
                      {myTodayAttendance?.clockIn 
                        ? format(new Date(myTodayAttendance.clockIn), "HH:mm") 
                        : "— : —"}
                    </div>
                    <div className="text-xs text-muted-foreground font-medium">שעת כניסה</div>
                  </div>

                  <div className="flex w-full gap-3">
                    {!myTodayAttendance?.clockIn ? (
                      <Button 
                        className="flex-1 h-16 text-lg font-bold gap-2" 
                        onClick={() => clockInMutation.mutate()}
                        disabled={clockInMutation.isPending}
                        data-testid="button-clock-in"
                      >
                        <Play className="w-5 h-5 fill-current" />
                        כניסה
                      </Button>
                    ) : !myTodayAttendance.clockOut ? (
                      <Button 
                        variant="destructive" 
                        className="flex-1 h-16 text-lg font-bold gap-2"
                        onClick={() => clockOutMutation.mutate()}
                        disabled={clockOutMutation.isPending}
                        data-testid="button-clock-out"
                      >
                        <Square className="w-5 h-5 fill-current" />
                        יציאה
                      </Button>
                    ) : (
                      <div className="flex-1 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-center font-bold">
                        המשמרת הסתיימה
                        <div className="text-sm font-medium opacity-80 mt-1">
                          יציאה ב-{format(new Date(myTodayAttendance.clockOut), "HH:mm")}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Attendance History/Admin Table */}
            <Card className="bg-card border-card-border lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <History className="w-5 h-5 text-primary" />
                  {isAdmin ? "יומן נוכחות (כל העובדים)" : "היסטוריית נוכחות אישית"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {isAdmin && <TableHead className="text-right">עובד</TableHead>}
                      <TableHead className="text-right">תאריך</TableHead>
                      <TableHead className="text-center">כניסה</TableHead>
                      <TableHead className="text-center">יציאה</TableHead>
                      <TableHead className="text-center">משך</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendance.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={isAdmin ? 5 : 4} className="text-center py-8 text-muted-foreground">
                          אין רישומי נוכחות להצגה
                        </TableCell>
                      </TableRow>
                    ) : (
                      attendance
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .map((a) => {
                          const u = users.find(user => user.id === a.userId);
                          if (!isAdmin && a.userId !== user?.id) return null;
                          return (
                            <TableRow key={a.id}>
                              {isAdmin && (
                                <TableCell className="font-medium text-xs">
                                  {u ? getDisplayName(u) : "—"}
                                </TableCell>
                              )}
                              <TableCell className="text-xs">{format(parseISO(a.date), "dd/MM/yyyy")}</TableCell>
                              <TableCell className="text-center text-xs tabular-nums">
                                {a.clockIn ? format(new Date(a.clockIn), "HH:mm") : "—"}
                              </TableCell>
                              <TableCell className="text-center text-xs tabular-nums">
                                {a.clockOut ? format(new Date(a.clockOut), "HH:mm") : "—"}
                              </TableCell>
                              <TableCell className="text-center text-xs font-bold text-primary">
                                {formatDuration(a.clockIn, a.clockOut)}
                              </TableCell>
                            </TableRow>
                          );
                        })
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// --- Subcomponents ---

function AddShiftDialog({ users, onAdd, isPending }: { users: User[], onAdd: (data: any) => void, isPending: boolean }) {
  const [open, setOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(insertShiftSchema),
    defaultValues: {
      userId: "",
      date: format(new Date(), "yyyy-MM-dd"),
      startTime: "08:00",
      endTime: "16:00",
      role: "",
      notes: "",
    },
  });

  const onSubmit = (data: any) => {
    onAdd(data);
    setOpen(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2" data-testid="button-add-shift">
          <Plus className="w-4 h-4" />
          הוסף משמרת
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md bg-card border-card-border" dir="rtl">
        <DialogHeader>
          <DialogTitle>הוספת משמרת חדשה</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="userId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>עובד</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-shift-user">
                        <SelectValue placeholder="בחר עובד" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {getDisplayName(u)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>תאריך</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} data-testid="input-shift-date" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>שעת התחלה</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} data-testid="input-shift-start" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>שעת סיום</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} data-testid="input-shift-end" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>תפקיד</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="למשל: אחראי משמרת" data-testid="input-shift-role" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>הערות</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="הערות נוספות" data-testid="input-shift-notes" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-4">
              <Button type="submit" className="w-full" disabled={isPending} data-testid="button-submit-shift">
                שמור משמרת
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
