import { useUsers, useUpdateUserRole, useDeleteUser } from "@/hooks/use-users";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Users, Circle, ShieldCheck, Trash2, Crown } from "lucide-react";
import type { User } from "@shared/schema";

function getInitials(u: User) {
  return `${u.firstName?.[0] ?? ""}${u.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

function getDisplayName(u: User) {
  if (u.firstName || u.lastName) return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return u.email ?? "משתמש";
}

export default function Admin() {
  const { user: me } = useAuth();
  const { data: users, isLoading } = useUsers();
  const updateRole = useUpdateUserRole();
  const deleteUser = useDeleteUser();

  const totalUsers = users?.length ?? 0;
  const onlineCount = users?.filter((u) => u.isOnline).length ?? 0;
  const adminCount = users?.filter((u) => u.role === "admin").length ?? 0;

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 h-full overflow-auto" dir="rtl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-black text-foreground">פאנל מנהל</h1>
          <p className="text-xs text-muted-foreground">ניהול עובדים והרשאות</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: "סה\"כ עובדים", value: totalUsers, icon: Users, color: "text-blue-400" },
          { label: "מחוברים עכשיו", value: onlineCount, icon: Circle, color: "text-emerald-400" },
          { label: "מנהלים", value: adminCount, icon: Crown, color: "text-primary" },
        ].map((s) => (
          <Card key={s.label} className="p-4 bg-card border-card-border text-center">
            <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
            <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Users list */}
      <Card className="bg-card border-card-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center gap-2">
          <Users className="w-4 h-4 text-muted-foreground" />
          <h2 className="font-bold text-foreground">כל המשתמשים</h2>
        </div>

        <div className="divide-y divide-border">
          {users?.map((u) => (
            <div key={u.id} className="p-4 flex items-center gap-4" data-testid={`user-row-${u.id}`}>
              {/* Avatar */}
              <div className="relative shrink-0">
                <Avatar className="w-11 h-11">
                  <AvatarImage src={u.profileImageUrl ?? undefined} />
                  <AvatarFallback className="bg-primary/20 text-primary font-bold">
                    {getInitials(u)}
                  </AvatarFallback>
                </Avatar>
                {u.isOnline && (
                  <span className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-card" />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground truncate">{getDisplayName(u)}</span>
                  {u.id === me?.id && (
                    <Badge variant="outline" className="border-primary/40 text-primary text-xs">אתה</Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                  <span>{u.email}</span>
                  <span className="flex items-center gap-1">
                    <Circle className={`w-1.5 h-1.5 fill-current ${u.isOnline ? "text-emerald-500" : "text-slate-500"}`} />
                    {u.isOnline ? "מחובר" : "לא מחובר"}
                  </span>
                </div>
              </div>

              {/* Role selector */}
              {u.id !== me?.id ? (
                <Select
                  value={u.role}
                  onValueChange={(role) => updateRole.mutate({ id: u.id, role })}
                >
                  <SelectTrigger className="w-28 bg-background border-input text-sm" data-testid={`select-role-${u.id}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-popover-border">
                    <SelectItem value="worker">עובד</SelectItem>
                    <SelectItem value="admin">מנהל</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Badge className="bg-primary/20 text-primary border-primary/30 text-sm">
                  {u.role === "admin" ? "מנהל" : "עובד"}
                </Badge>
              )}

              {/* Delete */}
              {u.id !== me?.id && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="icon" variant="outline" className="border-destructive/30 text-destructive shrink-0" data-testid={`button-delete-user-${u.id}`}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="bg-card border-card-border" dir="rtl">
                    <AlertDialogHeader>
                      <AlertDialogTitle>מחיקת משתמש?</AlertDialogTitle>
                      <AlertDialogDescription className="text-muted-foreground">
                        האם אתה בטוח שברצונך למחוק את {getDisplayName(u)}? לא ניתן לבטל פעולה זו.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="flex-row-reverse">
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground"
                        onClick={() => deleteUser.mutate(u.id)}
                      >
                        מחק
                      </AlertDialogAction>
                      <AlertDialogCancel className="border-border">ביטול</AlertDialogCancel>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
