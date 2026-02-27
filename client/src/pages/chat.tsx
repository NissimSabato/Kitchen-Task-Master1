import { useState, useEffect, useRef } from "react";
import { useUsers } from "@/hooks/use-users";
import { useConversation, useSendMessage, useMarkRead } from "@/hooks/use-messages";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, Search, MessageCircle, Circle, ArrowRight } from "lucide-react";
import type { User } from "@shared/schema";
import { format } from "date-fns";

function getInitials(user: User) {
  return `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

function getDisplayName(user: User) {
  if (user.firstName || user.lastName) return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return user.email ?? "משתמש";
}

function formatTime(date: Date | string) {
  try { return format(new Date(date), "HH:mm"); } catch { return ""; }
}

export default function Chat() {
  const { user: me } = useAuth();
  const { data: users, isLoading: usersLoading } = useUsers();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [messageText, setMessageText] = useState("");
  const [showConversation, setShowConversation] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading: msgsLoading } = useConversation(selectedUserId);
  const sendMessage = useSendMessage();
  const markRead = useMarkRead(selectedUserId);

  const filteredUsers = users?.filter((u) => {
    if (u.id === me?.id) return false;
    if (!search) return true;
    return getDisplayName(u).toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase());
  }) ?? [];

  const selectedUser = users?.find((u) => u.id === selectedUserId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (selectedUserId) markRead.mutate();
  }, [selectedUserId, messages?.length]);

  const handleSend = () => {
    if (!messageText.trim() || !selectedUserId) return;
    sendMessage.mutate({ receiverId: selectedUserId, text: messageText });
    setMessageText("");
  };

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    setShowConversation(true);
  };

  const handleBack = () => {
    setShowConversation(false);
  };

  return (
    <div className="flex h-full" dir="rtl">
      {/* Users sidebar */}
      <div
        className={`
          ${showConversation ? "hidden" : "flex"} md:flex
          w-full md:w-72 border-l border-border flex-col bg-card/50 shrink-0
        `}
      >
        <div className="p-3 sm:p-4 border-b border-border">
          <h2 className="font-bold text-foreground mb-3">צ&apos;אט צוות</h2>
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="חפש עובד..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 bg-background border-input text-sm h-11"
              data-testid="input-user-search"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {usersLoading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-sm">אין משתמשים</div>
          ) : (
            filteredUsers.map((u) => (
              <button
                key={u.id}
                className={`w-full p-3 sm:p-4 flex items-center gap-3 text-right transition-colors min-h-[64px] ${
                  selectedUserId === u.id
                    ? "bg-primary/15 border-l-2 border-primary"
                    : "hover:bg-muted/40 active:bg-muted/60"
                }`}
                onClick={() => handleSelectUser(u.id)}
                data-testid={`button-chat-user-${u.id}`}
              >
                <div className="relative shrink-0">
                  <Avatar className="w-11 h-11">
                    <AvatarImage src={u.profileImageUrl ?? undefined} />
                    <AvatarFallback className="bg-primary/20 text-primary text-sm font-bold">
                      {getInitials(u)}
                    </AvatarFallback>
                  </Avatar>
                  {u.isOnline && (
                    <span className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-card" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-foreground truncate">{getDisplayName(u)}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Circle className={`w-1.5 h-1.5 fill-current ${u.isOnline ? "text-emerald-500" : "text-slate-500"}`} />
                    {u.isOnline ? "מחובר" : "לא מחובר"}
                  </div>
                </div>
                <Badge variant="outline" className="border-border text-xs text-muted-foreground shrink-0">
                  {u.role === "admin" ? "מנהל" : "עובד"}
                </Badge>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat window */}
      <div
        className={`
          ${showConversation ? "flex" : "hidden"} md:flex
          flex-1 flex-col min-w-0
        `}
      >
        {selectedUser ? (
          <>
            {/* Chat header */}
            <div className="p-3 sm:p-4 border-b border-border flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden shrink-0 h-9 w-9"
                onClick={handleBack}
                data-testid="button-back-to-users"
              >
                <ArrowRight className="w-5 h-5" />
              </Button>
              <div className="relative shrink-0">
                <Avatar className="w-9 h-9">
                  <AvatarImage src={selectedUser.profileImageUrl ?? undefined} />
                  <AvatarFallback className="bg-primary/20 text-primary text-sm font-bold">
                    {getInitials(selectedUser)}
                  </AvatarFallback>
                </Avatar>
                {selectedUser.isOnline && (
                  <span className="absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-card" />
                )}
              </div>
              <div>
                <div className="font-bold text-foreground">{getDisplayName(selectedUser)}</div>
                <div className="text-xs text-muted-foreground">
                  {selectedUser.isOnline ? "מחובר עכשיו" : "לא מחובר"}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              {msgsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-3/4 rounded-2xl" />)}
                </div>
              ) : messages?.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
                  <MessageCircle className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">אין הודעות עדיין. תגיד שלום!</p>
                </div>
              ) : (
                messages?.map((msg) => {
                  const isMe = msg.senderId === me?.id;
                  return (
                    <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm ${
                          isMe
                            ? "bg-primary text-primary-foreground rounded-tr-sm"
                            : "bg-card border border-border text-foreground rounded-tl-sm"
                        }`}
                        data-testid={`message-${msg.id}`}
                      >
                        {msg.text && <p className="leading-relaxed">{msg.text}</p>}
                        {msg.imageUrl && <img src={msg.imageUrl} alt="תמונה" className="rounded-lg max-w-full mt-1" />}
                        <div className={`text-xs mt-1 ${isMe ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                          {formatTime(msg.createdAt!)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 sm:p-4 border-t border-border flex gap-2">
              <Input
                placeholder="כתוב הודעה..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                className="flex-1 bg-background border-input h-11 text-base"
                data-testid="input-message"
              />
              <Button
                size="icon"
                className="h-11 w-11 shrink-0"
                onClick={handleSend}
                disabled={!messageText.trim() || sendMessage.isPending}
                data-testid="button-send-message"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-muted-foreground p-8">
            <MessageCircle className="w-16 h-16 mb-4 opacity-20" />
            <h3 className="text-xl font-bold text-foreground mb-2">בחר שיחה</h3>
            <p className="text-sm">בחר עובד מהרשימה כדי להתחיל לשוחח</p>
          </div>
        )}
      </div>
    </div>
  );
}
