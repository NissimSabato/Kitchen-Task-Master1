import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Maximize2, Camera, Circle, Activity, Video } from "lucide-react";

interface CameraFeed {
  id: string;
  name: string;
  status: "live" | "offline";
  resolution: string;
}

const INITIAL_CAMERAS: CameraFeed[] = [
  { id: "1", name: "כניסה", status: "live", resolution: "1080p" },
  { id: "2", name: "מטבח", status: "live", resolution: "1080p" },
  { id: "3", name: "שולחנות", status: "live", resolution: "1080p" },
  { id: "4", name: "בר", status: "live", resolution: "1080p" },
  { id: "5", name: "מחסן", status: "live", resolution: "1080p" },
  { id: "6", name: "חנייה", status: "live", resolution: "1080p" },
];

function LiveClock() {
  const [time, setTime] = useState(new Date().toLocaleTimeString("he-IL"));

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString("he-IL"));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return <span className="font-mono text-xs">{time}</span>;
}

function MotionIndicator() {
  const [motion, setMotion] = useState(Math.floor(Math.random() * 100));

  useEffect(() => {
    const interval = setInterval(() => {
      setMotion(Math.floor(Math.random() * 100));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center gap-1 text-[10px] text-emerald-400">
      <Activity className="w-3 h-3" />
      <span>Motion: {motion}%</span>
    </div>
  );
}

function CameraCard({ camera, onFullscreen }: { camera: CameraFeed; onFullscreen: (cam: CameraFeed) => void }) {
  return (
    <Card className="overflow-hidden bg-slate-950 border-slate-800 hover-elevate group" data-testid={`card-camera-${camera.id}`}>
      <div className="relative aspect-video bg-gradient-to-br from-slate-900 to-black flex items-center justify-center overflow-hidden">
        <Camera className="w-12 h-12 text-slate-800" />
        
        {/* Overlay info */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          <Badge variant="outline" className="bg-black/50 border-0 text-[10px] text-white flex items-center gap-1 h-5">
            <div className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
            REC
          </Badge>
          <Badge variant="outline" className="bg-black/50 border-0 text-[10px] text-white h-5">
            {camera.resolution}
          </Badge>
        </div>

        <div className="absolute top-2 right-2">
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-white/70 hover:text-white bg-black/20" 
            onClick={() => onFullscreen(camera)}
            data-testid={`button-fullscreen-${camera.id}`}
          >
            <Maximize2 className="w-4 h-4" />
          </Button>
        </div>

        <div className="absolute bottom-2 right-2 left-2 flex items-end justify-between">
          <div className="flex flex-col gap-0.5">
             <div className="flex items-center gap-1.5">
                <div className={`w-2 h-2 rounded-full ${camera.status === 'live' ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                <span className="text-[10px] font-bold text-white uppercase tracking-wider">LIVE</span>
             </div>
             <MotionIndicator />
          </div>
          <div className="text-white/50">
            <LiveClock />
          </div>
        </div>

        {/* Scanline effect */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.02),rgba(0,255,0,0.01),rgba(0,0,255,0.02))] bg-[length:100%_2px,3px_100%]" />
      </div>
      <div className="p-3 border-t border-slate-800 flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-200">{camera.name}</h3>
        <Badge variant="secondary" className="text-[10px] h-5 bg-slate-800 text-slate-300 border-0">
          CH-0{camera.id}
        </Badge>
      </div>
    </Card>
  );
}

export default function CamerasPage() {
  const [fullscreenCam, setFullscreenCam] = useState<CameraFeed | null>(null);
  const [cameras] = useState<CameraFeed[]>(INITIAL_CAMERAS);

  return (
    <div className="p-6 h-full overflow-auto bg-background" dir="rtl">
      <div className="flex flex-col gap-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Video className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-foreground">מצלמות חכמות</h1>
              <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium">
                <Circle className="w-2 h-2 fill-current animate-pulse" />
                כל המצלמות פעילות
              </div>
            </div>
          </div>

          <Dialog>
            <DialogTrigger asChild>
              <Button data-testid="button-add-camera">
                הוסף מצלמה
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]" dir="rtl">
              <DialogHeader>
                <DialogTitle>הוספת מצלמת IP</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">שם המצלמה</Label>
                  <Input id="name" placeholder="למשל: מחסן אחורי" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="url">כתובת RTSP / Stream</Label>
                  <Input id="url" placeholder="rtsp://admin:password@192.168.1.100:554/live" />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button variant="outline">ביטול</Button>
                <Button>שמור מצלמה</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Camera Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cameras.map((cam) => (
            <CameraCard 
              key={cam.id} 
              camera={cam} 
              onFullscreen={(c) => setFullscreenCam(c)} 
            />
          ))}
        </div>

        {/* Footer Note */}
        <Card className="bg-muted/30 border-dashed border-muted-foreground/20 p-4 mt-4">
          <p className="text-xs text-muted-foreground text-center">
            לחיבור מצלמות אמיתיות נדרשת תשתית NVR/VMS עם תמיכת WebRTC
          </p>
        </Card>
      </div>

      {/* Fullscreen Dialog */}
      <Dialog open={!!fullscreenCam} onOpenChange={(open) => !open && setFullscreenCam(null)}>
        <DialogContent className="max-w-[95vw] w-full p-0 bg-black border-slate-800 overflow-hidden" dir="rtl">
          {fullscreenCam && (
            <div className="relative aspect-video w-full flex items-center justify-center">
               <Camera className="w-24 h-24 text-slate-900" />
               <div className="absolute top-4 right-4 flex items-center gap-3">
                  <h2 className="text-xl font-bold text-white drop-shadow-md">{fullscreenCam.name}</h2>
                  <Badge className="bg-red-600 text-white border-0">LIVE</Badge>
               </div>
               <div className="absolute bottom-4 right-4 text-white/70 font-mono text-lg">
                  <LiveClock />
               </div>
               <div className="absolute bottom-4 left-4 flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold uppercase tracking-widest text-sm">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Secure Stream
                  </div>
                  <div className="text-white/40 text-xs">Bitrate: 4.2 Mbps | Latency: 42ms</div>
               </div>
               {/* Scanline effect for fullscreen */}
               <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.02),rgba(0,255,0,0.01),rgba(0,0,255,0.02))] bg-[length:100%_2px,3px_100%] opacity-50" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
