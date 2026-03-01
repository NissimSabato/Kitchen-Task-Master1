import { useState, useEffect, useRef, useCallback } from "react";
import { useUsers } from "@/hooks/use-users";
import { useConversation, useSendMessage, useMarkRead, useUnreadCounts } from "@/hooks/use-messages";
import { useAuth } from "@/hooks/use-auth";
import { useWebSocket } from "@/hooks/use-websocket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, Search, MessageCircle, Circle, ArrowRight, Paperclip, Mic, MicOff, X, Play } from "lucide-react";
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

async function resizeImageToBase64(file: File, maxWidth = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Chat() {
  const { user: me } = useAuth();
  useWebSocket();
  const { data: users, isLoading: usersLoading } = useUsers();
  const { data: unreadCounts = {} } = useUnreadCounts();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [messageText, setMessageText] = useState("");
  const [showConversation, setShowConversation] = useState(false);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  const clearMedia = useCallback(() => {
    setImagePreview(null);
    setAudioBlob(null);
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioPreviewUrl(null);
  }, [audioPreviewUrl]);

  const handleSend = async () => {
    if (!selectedUserId) return;
    if (!messageText.trim() && !imagePreview && !audioBlob) return;

    if (audioBlob) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        sendMessage.mutate({ receiverId: selectedUserId, audioUrl: base64 });
        clearMedia();
        setMessageText("");
      };
      reader.readAsDataURL(audioBlob);
      return;
    }

    sendMessage.mutate({
      receiverId: selectedUserId,
      text: messageText.trim() || undefined,
      imageUrl: imagePreview ?? undefined,
    });
    setMessageText("");
    clearMedia();
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const base64 = await resizeImageToBase64(file);
      setImagePreview(base64);
      setAudioBlob(null);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
    } catch {}
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/ogg" });
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioPreviewUrl(url);
        setImagePreview(null);
      };
      mr.start(100);
      mediaRecorderRef.current = mr;
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(s => {
          if (s >= 59) { stopRecording(); return s; }
          return s + 1;
        });
      }, 1000);
    } catch {}
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    setShowConversation(true);
    clearMedia();
    setMessageText("");
  };

  return (
    <div className="flex h-full" dir="rtl">
      <input
        type="file"
        accept="image/*"
        ref={fileInputRef}
        className="hidden"
        onChange={handleImagePick}
        data-testid="input-image-file"
      />

      {/* Users sidebar */}
      <div className={`${showConversation ? "hidden" : "flex"} md:flex w-full md:w-72 border-l border-border flex-col bg-card/50 shrink-0`}>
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
            filteredUsers.map((u) => {
              const unread = unreadCounts[u.id] ?? 0;
              return (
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
                  {unread > 0 ? (
                    <span
                      className="flex items-center justify-center min-w-[22px] h-[22px] rounded-full bg-emerald-500 text-white text-[11px] font-bold px-1.5 shrink-0"
                      data-testid={`badge-unread-${u.id}`}
                    >
                      {unread > 99 ? "99+" : unread}
                    </span>
                  ) : (
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {u.role === "admin" ? "מנהל" : "עובד"}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat window */}
      <div className={`${showConversation ? "flex" : "hidden"} md:flex flex-1 flex-col min-w-0`}>
        {selectedUser ? (
          <>
            {/* Header */}
            <div className="p-3 sm:p-4 border-b border-border flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden shrink-0 h-9 w-9"
                onClick={() => setShowConversation(false)}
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
                        {msg.imageUrl && (
                          <img
                            src={msg.imageUrl}
                            alt="תמונה"
                            className="rounded-lg max-w-full mt-1 cursor-pointer"
                            onClick={() => window.open(msg.imageUrl!, "_blank")}
                          />
                        )}
                        {msg.audioUrl && (
                          <audio
                            controls
                            src={msg.audioUrl}
                            className="mt-1 max-w-full h-9"
                            data-testid={`audio-${msg.id}`}
                          />
                        )}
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

            {/* Media preview */}
            {(imagePreview || audioPreviewUrl) && (
              <div className="px-3 sm:px-4 pb-2 flex items-center gap-2">
                {imagePreview && (
                  <div className="relative inline-block">
                    <img src={imagePreview} alt="תצוגה מקדימה" className="h-20 w-20 object-cover rounded-lg border border-border" />
                    <button
                      onClick={clearMedia}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive rounded-full flex items-center justify-center"
                      data-testid="button-remove-image-preview"
                    >
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                )}
                {audioPreviewUrl && (
                  <div className="flex items-center gap-2 bg-muted/50 rounded-xl px-3 py-2 flex-1">
                    <Play className="w-4 h-4 text-muted-foreground shrink-0" />
                    <audio controls src={audioPreviewUrl} className="h-8 flex-1" data-testid="audio-preview" />
                    <button onClick={clearMedia} data-testid="button-remove-audio-preview">
                      <X className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Input bar */}
            <div className="p-3 sm:p-4 border-t border-border flex gap-2 items-center">
              {/* Image attach */}
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRecording}
                data-testid="button-attach-image"
              >
                <Paperclip className="w-5 h-5" />
              </Button>

              {/* Mic / recording */}
              <Button
                variant="ghost"
                size="icon"
                className={`h-11 w-11 shrink-0 transition-colors ${
                  isRecording
                    ? "text-red-500 animate-pulse bg-red-500/10 hover:bg-red-500/20"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={isRecording ? stopRecording : startRecording}
                disabled={!!imagePreview}
                data-testid="button-record-audio"
              >
                {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </Button>

              {isRecording ? (
                <div className="flex-1 flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 h-11">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-sm text-red-400 font-medium">
                    מקליט... {Math.floor(recordSeconds / 60).toString().padStart(2, "0")}:{(recordSeconds % 60).toString().padStart(2, "0")}
                  </span>
                </div>
              ) : (
                <Input
                  placeholder="כתוב הודעה..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                  className="flex-1 bg-background border-input h-11 text-base"
                  disabled={!!audioBlob && !messageText}
                  data-testid="input-message"
                />
              )}

              {/* Send */}
              <Button
                size="icon"
                className="h-11 w-11 shrink-0"
                onClick={handleSend}
                disabled={
                  sendMessage.isPending ||
                  isRecording ||
                  (!messageText.trim() && !imagePreview && !audioBlob)
                }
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
