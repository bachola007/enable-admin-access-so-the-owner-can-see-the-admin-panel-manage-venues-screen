import { Button } from "@/components/ui/button";
import { useChromecast } from "@/hooks/useChromecast";
import { trackCastStartedEvent } from "@/utils/analytics";
import { Cast, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface CastControlProps {
  streamUrl: string;
  nowPlaying?: any;
}

export function CastControl({ streamUrl, nowPlaying }: CastControlProps) {
  const {
    isAvailable,
    isCasting,
    isConnecting,
    deviceName,
    startCasting,
    stopCasting,
  } = useChromecast(streamUrl);
  const [hasTrackedCast, setHasTrackedCast] = useState(false);

  useEffect(() => {
    if (isCasting && !hasTrackedCast && deviceName) {
      trackCastStartedEvent({
        streamUrl,
        deviceName,
        songTitle: nowPlaying?.now_playing?.song?.title,
        songArtist: nowPlaying?.now_playing?.song?.artist,
      });

      setHasTrackedCast(true);
      toast.success(`Casting to ${deviceName}`);
    }

    if (!isCasting) {
      setHasTrackedCast(false);
    }
  }, [isCasting, hasTrackedCast, streamUrl, nowPlaying, deviceName]);

  const handleCastClick = async () => {
    if (isCasting) {
      await stopCasting();
      toast.info("Disconnected from Chromecast");
    } else {
      try {
        const success = await startCasting();
        if (!success) {
          toast.error("Failed to connect to Chromecast");
        }
      } catch (error) {
        console.error("Cast error:", error);
        toast.error("Failed to connect to Chromecast");
      }
    }
  };

  if (!isAvailable) {
    return null;
  }

  return (
    <Button
      onClick={handleCastClick}
      variant="ghost"
      size="icon"
      disabled={isConnecting}
      className={`btn-touch-target transition-all duration-200 hover:scale-110 active:scale-95 ${
        isCasting
          ? "text-accent hover:text-accent/80"
          : "text-foreground hover:text-foreground/80 hover:bg-white/10 active:bg-white/20"
      }`}
      title={isCasting ? "Disconnect from Chromecast" : "Cast to Chromecast"}
    >
      {isConnecting ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : (
        <Cast className={`w-5 h-5 ${isCasting ? "fill-current" : ""}`} />
      )}
    </Button>
  );
}
