import { useState, useEffect, useRef, useCallback, forwardRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Maximize2, Camera, Circle, Activity, Video, Plus, Trash2, Bot,
  AlertTriangle, CheckCircle, Eye, EyeOff, Upload, Bell, BellOff,
  ShieldAlert, Sparkles, X, RefreshCw, Wifi, WifiOff, Zap
} from "lucide-react";

interface CameraFeed {
  id: number;
  name: string;
  location: string | null;
  streamUrl: string | null;
  streamType: string;
  isActive: boolean;
  sortOrder: number;
}

interface CameraAlert {
  id: number;
  cameraId: number | null;
  cameraName: string;
  alertType: string;
  severity: string;
  title: string;
  description: string;
  isRead: boolean;
  isResolved: boolean;
  createdAt: string;
}

const SEVERITY_COLORS: Record<string, string> = {
  low: "bg-slate-700 text-slate-200",
  medium: "bg-yellow-900/60 text-yellow-200 border-yellow-700",
  high: "bg-orange-900/60 text-orange-200 border-orange-700",
  critical: "bg-red-900/60 text-red-200 border-red-700 animate-pulse",
};

const ALERT_TYPE_LABELS: Record<string, string> = {
  safety: "בטיחות",
  cleanliness: "ניקיון",
  maintenance: "תחזוקה",
  behavior: "התנהגות",
  equipment: "ציוד",
  other: "אחר",
};

const DEFAULT_CAMERAS = [
  { name: "כניסה ראשית", location: "כניסה" },
  { name: "מטבח", location: "מטבח" },
  { name: "אזור שולחנות", location: "אולם" },
  { name: "בר", location: "בר" },
  { name: "מחסן", location: "מחסן" },
  { name: "חנייה", location: "חוץ" },
];

function LiveClock() {
  const [time, setTime] = useState(new Date().toLocaleTimeString("he-IL"));
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date().toLocaleTimeString("he-IL")), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="font-mono text-xs">{time}</span>;
}

function MotionIndicator({ cameraId }: { cameraId: number }) {
  const [motion, setMotion] = useState(Math.floor(Math.random() * 40));
  useEffect(() => {
    const interval = setInterval(() => setMotion(Math.floor(Math.random() * 80)), 4000 + cameraId * 300);
    return () => clearInterval(interval);
  }, [cameraId]);
  return (
    <div className="flex items-center gap-1 text-[10px] text-emerald-400">
      <Activity className="w-3 h-3" />
      <span>Motion: {motion}%</span>
    </div>
  );
}

function MjpegStream({ url, cameraName }: { url: string; cameraName: string }) {
  const [error, setError] = useState(false);
  if (error) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500">
        <WifiOff className="w-8 h-8" />
        <span className="text-xs">לא ניתן להתחבר</span>
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={cameraName}
      className="w-full h-full object-cover"
      onError={() => setError(true)}
    />
  );
}

const PhoneCameraStream = forwardRef<HTMLVideoElement, { onReady?: () => void }>(
  function PhoneCameraStream({ onReady }, ref) {
    const [error, setError] = useState<string | null>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
      let stream: MediaStream | null = null;
      const start = async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false,
          });
          const vid = (ref as React.RefObject<HTMLVideoElement>)?.current;
          if (vid) {
            vid.srcObject = stream;
            setReady(true);
            onReady?.();
          }
        } catch {
          setError("לא ניתן לגשת למצלמה — אפשר גישה בהגדרות הדפדפן");
        }
      };
      start();
      return () => { stream?.getTracks().forEach(t => t.stop()); };
    }, []);

    if (error) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center">
          <Camera className="w-8 h-8 text-slate-600" />
          <span className="text-xs text-slate-500">{error}</span>
        </div>
      );
    }

    return (
      <>
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-slate-600 animate-spin" />
          </div>
        )}
        <video
          ref={ref}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}
        />
      </>
    );
  }
);

const REALTIME_INTERVAL_MS = 20000; // analyze every 20 seconds

function captureFrameFromVideo(video: HTMLVideoElement): string | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.7).split(",")[1];
  } catch {
    return null;
  }
}

function CameraCard({
  camera,
  onFullscreen,
  onAnalyze,
  analyzing,
}: {
  camera: CameraFeed;
  onFullscreen: (cam: CameraFeed) => void;
  onAnalyze: (cam: CameraFeed, imgData: string) => void;
  analyzing: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const phoneVideoRef = useRef<HTMLVideoElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [realtimeActive, setRealtimeActive] = useState(camera.streamType === "phone");
  const [lastResult, setLastResult] = useState<{ status: string; summary: string } | null>(null);
  const [phoneReady, setPhoneReady] = useState(false);

  const isMjpeg = camera.streamType === "mjpeg" && camera.streamUrl;
  const isPhone = camera.streamType === "phone";

  // Real-time analysis loop
  useEffect(() => {
    if (!realtimeActive || !isPhone) return;

    const runAnalysis = async () => {
      const video = phoneVideoRef.current;
      if (!video || !phoneReady) return;
      const frame = captureFrameFromVideo(video);
      if (!frame) return;
      try {
        const res = await fetch("/api/cameras/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageData: frame, cameraId: camera.id, cameraName: camera.name }),
          credentials: "include",
        });
        const data = await res.json();
        setLastResult({ status: data.overallStatus, summary: data.summary });
      } catch { /* silent */ }
    };

    runAnalysis(); // immediate first run
    intervalRef.current = setInterval(runAnalysis, REALTIME_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [realtimeActive, isPhone, phoneReady, camera.id, camera.name]);

  const handleAnalyze = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = (ev.target?.result as string).split(",")[1];
      onAnalyze(camera, base64);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const captureAndAnalyzeNow = () => {
    const video = phoneVideoRef.current;
    if (!video) return;
    const frame = captureFrameFromVideo(video);
    if (frame) onAnalyze(camera, frame);
  };

  return (
    <Card className="overflow-hidden bg-slate-950 border-slate-800 group" data-testid={`card-camera-${camera.id}`}>
      <div className="relative aspect-video bg-gradient-to-br from-slate-900 to-black flex items-center justify-center overflow-hidden">
        {isPhone ? (
          <PhoneCameraStream ref={phoneVideoRef} onReady={() => setPhoneReady(true)} />
        ) : isMjpeg ? (
          <MjpegStream url={camera.streamUrl!} cameraName={camera.name} />
        ) : (
          <Camera className="w-10 h-10 text-slate-800" />
        )}

        {/* Real-time AI overlay result */}
        {isPhone && lastResult && (
          <div className={`absolute bottom-8 right-2 left-2 rounded-md px-2 py-1.5 text-[10px] leading-snug backdrop-blur-sm
            ${lastResult.status === "critical" ? "bg-red-900/80 text-red-200 border border-red-700" :
              lastResult.status === "warning"  ? "bg-orange-900/80 text-orange-200 border border-orange-700" :
                                                  "bg-emerald-900/80 text-emerald-200 border border-emerald-700"}`}>
            <span className="font-bold ml-1">
              {lastResult.status === "critical" ? "⚠ " : lastResult.status === "warning" ? "⚡ " : "✓ "}
            </span>
            {lastResult.summary}
          </div>
        )}

        <div className="absolute top-2 right-2 flex flex-col gap-1">
          <Badge variant="outline" className="bg-black/70 border-0 text-[10px] text-white flex items-center gap-1 h-5 px-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            REC
          </Badge>
          {realtimeActive && (
            <Badge className="bg-purple-700/90 border-purple-500 text-[10px] text-white flex items-center gap-1 h-5 px-1.5 animate-pulse">
              <Bot className="w-2.5 h-2.5" />
              AI LIVE
            </Badge>
          )}
        </div>

        <div className="absolute top-2 left-2 flex gap-1">
          <Button
            variant="ghost" size="icon"
            className="w-7 h-7 text-white/70 hover:text-white bg-black/30 hover:bg-black/60"
            onClick={() => onFullscreen(camera)}
            data-testid={`button-fullscreen-${camera.id}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </Button>

          {isPhone ? (
            <>
              {/* Real-time toggle */}
              <Button
                variant="ghost" size="icon"
                className={`w-7 h-7 bg-black/30 hover:bg-black/60 ${realtimeActive ? "text-purple-400 hover:text-purple-300" : "text-slate-400 hover:text-white"}`}
                onClick={() => setRealtimeActive(v => !v)}
                title={realtimeActive ? "עצור ניתוח בזמן אמת" : "הפעל ניתוח AI בזמן אמת"}
                data-testid={`button-realtime-${camera.id}`}
              >
                {realtimeActive ? <Zap className="w-3.5 h-3.5 fill-purple-400" /> : <Zap className="w-3.5 h-3.5" />}
              </Button>
              {/* Capture now */}
              <Button
                variant="ghost" size="icon"
                className="w-7 h-7 text-amber-400/80 hover:text-amber-300 bg-black/30 hover:bg-black/60"
                onClick={captureAndAnalyzeNow}
                disabled={analyzing || !phoneReady}
                title="נתח פריים עכשיו"
                data-testid={`button-capture-${camera.id}`}
              >
                {analyzing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost" size="icon"
                className="w-7 h-7 text-amber-400/80 hover:text-amber-300 bg-black/30 hover:bg-black/60"
                onClick={handleAnalyze}
                disabled={analyzing}
                title="ניתוח AI - העלה תמונה"
                data-testid={`button-analyze-${camera.id}`}
              >
                {analyzing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
              </Button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </>
          )}
        </div>

        <div className="absolute bottom-2 right-2 left-2 flex items-end justify-between">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${camera.isActive ? "bg-emerald-500" : "bg-slate-500"}`} />
              <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                {camera.isActive ? "LIVE" : "OFFLINE"}
              </span>
            </div>
            <MotionIndicator cameraId={camera.id} />
          </div>
          <div className="text-white/50">
            <LiveClock />
          </div>
        </div>

        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.08)_50%)] bg-[length:100%_2px] opacity-60" />
      </div>

      <div className="p-2.5 border-t border-slate-800 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-slate-200">{camera.name}</h3>
          {camera.location && <p className="text-[11px] text-slate-500">{camera.location}</p>}
        </div>
        <div className="flex items-center gap-1.5">
          {isPhone && <Badge className="bg-purple-900/50 text-purple-300 border-purple-700 text-[10px] h-4 px-1">📱 PHONE</Badge>}
          {isMjpeg && <Badge className="bg-blue-900/50 text-blue-300 border-blue-700 text-[10px] h-4 px-1">MJPEG</Badge>}
          <Badge variant="secondary" className="text-[10px] h-4 px-1.5 bg-slate-800 text-slate-400 border-0">
            CH-{String(camera.id).padStart(2, "0")}
          </Badge>
        </div>
      </div>
    </Card>
  );
}

function AlertItem({ alert, onResolve, onRead }: {
  alert: CameraAlert;
  onResolve: (id: number) => void;
  onRead: (id: number) => void;
}) {
  const severityClass = SEVERITY_COLORS[alert.severity] || SEVERITY_COLORS.medium;
  return (
    <div
      className={`rounded-lg border p-3 flex gap-3 ${alert.isResolved ? "opacity-50" : ""} ${severityClass}`}
      onClick={() => !alert.isRead && onRead(alert.id)}
    >
      <div className="shrink-0 mt-0.5">
        {alert.severity === "critical" ? <ShieldAlert className="w-4 h-4 text-red-400" /> :
          alert.severity === "high" ? <AlertTriangle className="w-4 h-4 text-orange-400" /> :
            <AlertTriangle className="w-4 h-4 text-yellow-400" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold">{alert.title}</span>
          <Badge className="text-[10px] h-4 px-1 bg-black/30 border-0">{alert.cameraName}</Badge>
          <Badge className="text-[10px] h-4 px-1 bg-black/30 border-0">{ALERT_TYPE_LABELS[alert.alertType] || alert.alertType}</Badge>
          {!alert.isRead && <div className="w-2 h-2 rounded-full bg-primary" />}
        </div>
        <p className="text-[11px] mt-0.5 opacity-80 leading-relaxed">{alert.description}</p>
        <div className="flex items-center justify-between mt-1.5">
          <span className="text-[10px] opacity-60">{new Date(alert.createdAt).toLocaleString("he-IL")}</span>
          {!alert.isResolved && (
            <Button size="sm" variant="ghost" className="h-5 text-[10px] px-2 opacity-70 hover:opacity-100"
              onClick={(e) => { e.stopPropagation(); onResolve(alert.id); }}>
              <CheckCircle className="w-3 h-3 mr-1" />
              סגור
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CamerasPage() {
  const [fullscreenCam, setFullscreenCam] = useState<CameraFeed | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [analyzingCamera, setAnalyzingCamera] = useState<number | null>(null);
  const [showAlerts, setShowAlerts] = useState(false);
  const [newCam, setNewCam] = useState({ name: "", location: "", streamUrl: "", streamType: "demo" });
  const [analysisResult, setAnalysisResult] = useState<{ summary: string; overallStatus: string; alerts: any[] } | null>(null);
  const [analysisCamera, setAnalysisCamera] = useState<string>("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: cameras = [], isLoading } = useQuery<CameraFeed[]>({
    queryKey: ["/api/cameras"],
  });

  const { data: alerts = [], refetch: refetchAlerts } = useQuery<CameraAlert[]>({
    queryKey: ["/api/cameras/alerts"],
    refetchInterval: 30000,
  });

  const createCameraMutation = useMutation({
    mutationFn: async (data: typeof newCam) => {
      const res = await apiRequest("POST", "/api/cameras", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cameras"] });
      setAddOpen(false);
      setNewCam({ name: "", location: "", streamUrl: "", streamType: "demo" });
      toast({ title: "מצלמה נוספה בהצלחה" });
    },
  });

  const deleteCameraMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/cameras/${id}`);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/cameras"] }),
  });

  const updateAlertMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<CameraAlert> }) => {
      const res = await apiRequest("PUT", `/api/cameras/alerts/${id}`, updates);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/cameras/alerts"] }),
  });

  const handleAnalyze = useCallback(async (camera: CameraFeed, imageData: string) => {
    setAnalyzingCamera(camera.id);
    setAnalysisCamera(camera.name);
    setAnalysisResult(null);
    try {
      const res = await apiRequest("POST", "/api/cameras/analyze", {
        imageData,
        cameraId: camera.id,
        cameraName: camera.name,
      });
      const result = await res.json();
      setAnalysisResult(result);
      setShowAlerts(true);
      refetchAlerts();

      if (result.alerts?.length > 0) {
        toast({
          title: `נמצאו ${result.alerts.length} התראות`,
          description: result.summary,
          variant: result.overallStatus === "critical" ? "destructive" : "default",
        });
      } else {
        toast({ title: "ניתוח הושלם — הכל תקין", description: result.summary });
      }
    } catch {
      toast({ title: "שגיאה בניתוח", variant: "destructive" });
    } finally {
      setAnalyzingCamera(null);
    }
  }, [refetchAlerts, toast]);

  const seedDefaultCameras = async () => {
    for (const cam of DEFAULT_CAMERAS) {
      await apiRequest("POST", "/api/cameras", { ...cam, streamType: "demo" });
    }
    queryClient.invalidateQueries({ queryKey: ["/api/cameras"] });
  };

  const unreadAlerts = alerts.filter((a) => !a.isRead && !a.isResolved);
  const displayCameras = cameras.length > 0 ? cameras : [];

  return (
    <div className="p-6 h-full overflow-auto bg-background" dir="rtl">
      <div className="flex flex-col gap-6 max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Video className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-foreground">מצלמות חכמות</h1>
              <div className="flex items-center gap-1.5 text-xs font-medium">
                {cameras.length > 0 ? (
                  <span className="text-emerald-500 flex items-center gap-1">
                    <Circle className="w-2 h-2 fill-current animate-pulse" />
                    {cameras.filter((c) => c.isActive).length} מצלמות פעילות
                  </span>
                ) : (
                  <span className="text-slate-500">אין מצלמות מוגדרות</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadAlerts.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="border-red-700 text-red-400 hover:bg-red-900/20 gap-2"
                onClick={() => setShowAlerts(!showAlerts)}
                data-testid="button-show-alerts"
              >
                <Bell className="w-4 h-4" />
                {unreadAlerts.length} התראות
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAlerts(!showAlerts)}
              data-testid="button-toggle-alerts"
            >
              {showAlerts ? <EyeOff className="w-4 h-4 ml-1" /> : <Eye className="w-4 h-4 ml-1" />}
              {showAlerts ? "הסתר התראות" : "התראות AI"}
              {alerts.length > 0 && (
                <Badge className="mr-1 h-4 px-1 text-[10px]">{alerts.length}</Badge>
              )}
            </Button>

            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-camera" size="sm">
                  <Plus className="w-4 h-4 ml-1" />
                  הוסף מצלמה
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[440px]" dir="rtl">
                <DialogHeader>
                  <DialogTitle>הוספת מצלמה</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label>שם המצלמה *</Label>
                    <Input
                      placeholder="למשל: מטבח אחורי"
                      value={newCam.name}
                      onChange={(e) => setNewCam({ ...newCam, name: e.target.value })}
                      data-testid="input-camera-name"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>מיקום</Label>
                    <Input
                      placeholder="למשל: קומה ראשונה"
                      value={newCam.location}
                      onChange={(e) => setNewCam({ ...newCam, location: e.target.value })}
                      data-testid="input-camera-location"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>סוג חיבור</Label>
                    <Select value={newCam.streamType} onValueChange={(v) => setNewCam({ ...newCam, streamType: v })}>
                      <SelectTrigger data-testid="select-stream-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="demo">הדגמה (ללא stream)</SelectItem>
                        <SelectItem value="phone">📱 מצלמת פלאפון / Webcam (בדיקות)</SelectItem>
                        <SelectItem value="mjpeg">MJPEG HTTP Stream</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {newCam.streamType === "phone" && (
                    <div className="p-3 bg-blue-950/40 border border-blue-800 rounded-lg text-xs text-blue-300">
                      📱 מצלמת הדפדפן/פלאפון תופעל ישירות בכרטיס המצלמה. הדפדפן יבקש אישור גישה למצלמה.
                      <br />מתאים לבדיקות — מציג את המצלמה הקדמית/אחורית של המכשיר.
                    </div>
                  )}
                  {newCam.streamType === "mjpeg" && (
                    <div className="grid gap-2">
                      <Label>כתובת Stream (MJPEG URL)</Label>
                      <Input
                        placeholder="http://192.168.1.100/video.mjpeg"
                        value={newCam.streamUrl}
                        onChange={(e) => setNewCam({ ...newCam, streamUrl: e.target.value })}
                        data-testid="input-stream-url"
                        dir="ltr"
                      />
                      <p className="text-xs text-muted-foreground">
                        רוב מצלמות IP תומכות ב-MJPEG. בדוק בממשק המצלמה שלך תחת Network → Video Stream.
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setAddOpen(false)}>ביטול</Button>
                  <Button
                    onClick={() => createCameraMutation.mutate(newCam)}
                    disabled={!newCam.name || createCameraMutation.isPending}
                    data-testid="button-save-camera"
                  >
                    שמור מצלמה
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* AI Analysis Result Banner */}
        {analysisResult && (
          <Card className={`border ${
            analysisResult.overallStatus === "critical" ? "border-red-700 bg-red-950/30" :
            analysisResult.overallStatus === "warning" ? "border-orange-700 bg-orange-950/20" :
            "border-emerald-700 bg-emerald-950/20"
          }`}>
            <CardContent className="p-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Sparkles className={`w-5 h-5 mt-0.5 shrink-0 ${
                  analysisResult.overallStatus === "critical" ? "text-red-400" :
                  analysisResult.overallStatus === "warning" ? "text-orange-400" :
                  "text-emerald-400"
                }`} />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    ניתוח AI — {analysisCamera}
                    {analysisResult.overallStatus === "ok" && " — הכל תקין ✓"}
                    {analysisResult.overallStatus === "warning" && ` — נמצאו ${analysisResult.alerts?.length} בעיות`}
                    {analysisResult.overallStatus === "critical" && ` — התראה קריטית!`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{analysisResult.summary}</p>
                </div>
              </div>
              <Button size="icon" variant="ghost" className="w-6 h-6 shrink-0" onClick={() => setAnalysisResult(null)}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* AI Alerts Panel */}
        {showAlerts && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-primary" />
                  התראות AI
                </span>
                {unreadAlerts.length > 0 && (
                  <Badge variant="destructive" className="text-xs">{unreadAlerts.length} חדשות</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {alerts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Bot className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">אין התראות עדיין</p>
                  <p className="text-xs mt-1">לחץ על כפתור ה-AI בכרטיס מצלמה והעלה תמונה לניתוח</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                  {alerts.map((alert) => (
                    <AlertItem
                      key={alert.id}
                      alert={alert}
                      onResolve={(id) => updateAlertMutation.mutate({ id, updates: { isResolved: true, isRead: true } })}
                      onRead={(id) => updateAlertMutation.mutate({ id, updates: { isRead: true } })}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* AI Explanation */}
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Bot className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-foreground">ניטור AI חכם</p>
                <p className="text-xs text-muted-foreground mt-1">
                  לחץ על כפתור ה-<Bot className="w-3 h-3 inline" /> בכל מצלמה והעלה תמונה — ה-AI ינתח אוטומטית בטיחות, ניקיון, ציוד, והתנהגות עובדים. ההתראות נשמרות ומופיעות בלוח ההתראות.
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  <strong>לחיבור מצלמה אמיתית:</strong> בחר סוג "MJPEG" וספק את כתובת ה-HTTP של הסטרים מהמצלמה שלך.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Empty State */}
        {!isLoading && cameras.length === 0 && (
          <Card className="border-dashed border-muted-foreground/30">
            <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
              <Camera className="w-16 h-16 text-muted-foreground/30" />
              <div className="text-center">
                <p className="text-base font-semibold text-muted-foreground">אין מצלמות מוגדרות</p>
                <p className="text-xs text-muted-foreground/70 mt-1">הוסף מצלמות ידנית או טען את ברירות המחדל</p>
              </div>
              <div className="flex gap-3">
                <Button onClick={seedDefaultCameras} variant="outline" data-testid="button-seed-cameras">
                  טען 6 מצלמות לדוגמה
                </Button>
                <Button onClick={() => setAddOpen(true)} data-testid="button-add-first-camera">
                  <Plus className="w-4 h-4 ml-1" />
                  הוסף מצלמה
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Camera Grid */}
        {cameras.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayCameras.map((cam) => (
              <div key={cam.id} className="relative group">
                <CameraCard
                  camera={cam}
                  onFullscreen={setFullscreenCam}
                  onAnalyze={handleAnalyze}
                  analyzing={analyzingCamera === cam.id}
                />
                <Button
                  variant="ghost" size="icon"
                  className="absolute bottom-12 left-2 w-6 h-6 opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 bg-black/50 transition-opacity"
                  onClick={() => deleteCameraMutation.mutate(cam.id)}
                  data-testid={`button-delete-camera-${cam.id}`}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Dialog */}
      <Dialog open={!!fullscreenCam} onOpenChange={(open) => !open && setFullscreenCam(null)}>
        <DialogContent className="max-w-[95vw] w-full p-0 bg-black border-slate-800 overflow-hidden" dir="rtl">
          {fullscreenCam && (
            <div className="relative aspect-video w-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-black">
              {fullscreenCam.streamType === "mjpeg" && fullscreenCam.streamUrl ? (
                <MjpegStream url={fullscreenCam.streamUrl} cameraName={fullscreenCam.name} />
              ) : (
                <Camera className="w-24 h-24 text-slate-800" />
              )}
              <div className="absolute top-4 right-4 flex items-center gap-3">
                <h2 className="text-xl font-bold text-white drop-shadow-md">{fullscreenCam.name}</h2>
                <Badge className="bg-red-600 text-white border-0 flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </Badge>
              </div>
              <div className="absolute bottom-4 right-4 text-white/70 font-mono text-lg">
                <LiveClock />
              </div>
              <div className="absolute bottom-4 left-4 flex flex-col gap-1">
                <div className="flex items-center gap-2 text-emerald-400 font-bold uppercase tracking-widest text-sm">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {fullscreenCam.location || "Secure Stream"}
                </div>
              </div>
              <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.06)_50%)] bg-[length:100%_2px] opacity-40" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
