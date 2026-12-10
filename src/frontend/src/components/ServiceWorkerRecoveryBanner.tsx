import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw, Trash2 } from "lucide-react";

interface ServiceWorkerRecoveryBannerProps {
  onReload: () => void;
  onReset: () => void;
  isResetting?: boolean;
  hasError?: boolean;
}

export function ServiceWorkerRecoveryBanner({
  onReload,
  onReset,
  isResetting = false,
  hasError = false,
}: ServiceWorkerRecoveryBannerProps) {
  const title = hasError ? "App Load Error" : "App Update Available";
  const description = hasError
    ? "The app failed to load properly. Please refresh or reset to fix the issue."
    : "A new version of the app is available. Please refresh to load the latest version.";

  return (
    <div
      className="fixed top-4 left-4 right-4 z-50 max-w-2xl mx-auto"
      data-ocid="sw_recovery.banner"
    >
      <Alert className="bg-card/95 backdrop-blur-md border-warning/50 shadow-2xl">
        <AlertCircle className="h-5 w-5 text-warning" />
        <AlertTitle className="text-warning font-semibold text-base">
          {title}
        </AlertTitle>
        <AlertDescription className="text-muted-foreground space-y-3 mt-2">
          <p className="text-sm">{description}</p>
          <div className="flex flex-col xs:flex-row gap-2">
            <Button
              onClick={onReload}
              disabled={isResetting}
              data-ocid="sw_recovery.reload_button"
              className="bg-warning hover:bg-warning/90 text-primary-foreground flex-1 xs:flex-none touch-manipulation"
              size="sm"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh Now
            </Button>
            <Button
              onClick={onReset}
              disabled={isResetting}
              variant="outline"
              data-ocid="sw_recovery.reset_button"
              className="border-warning/40 text-warning hover:bg-warning/10 flex-1 xs:flex-none touch-manipulation"
              size="sm"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {isResetting ? "Resetting..." : "Reset & Refresh"}
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  );
}
