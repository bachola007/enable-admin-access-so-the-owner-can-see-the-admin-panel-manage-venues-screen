import {
  Check,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "pwa-install-dismissed";
const IOS_DISMISS_KEY = "pwa-ios-guide-dismissed";
const ANDROID_DISMISS_KEY = "pwa-android-guide-dismissed";
const DISMISS_COOLDOWN_DAYS = 7;

function isRecentlyDismissed(key: string): boolean {
  const stored = localStorage.getItem(key);
  if (!stored) return false;
  const dismissedTime = Number.parseInt(stored, 10);
  const daysSince = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24);
  return daysSince < DISMISS_COOLDOWN_DAYS;
}

function markDismissed(key: string) {
  localStorage.setItem(key, Date.now().toString());
}

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isSafari, setIsSafari] = useState(false);
  const [isChrome, setIsChrome] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [urlCopied, setUrlCopied] = useState(false);

  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://www.mawalkingradio.app";

  useEffect(() => {
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !(window as { MSStream?: unknown }).MSStream;
    setIsIOS(ios);

    const android = /Android/.test(navigator.userAgent);
    setIsAndroid(android);

    const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    setIsSafari(safari);

    const chrome =
      /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor);
    setIsChrome(chrome);

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true ||
      document.referrer.includes("android-app://");

    setIsStandalone(standalone);

    if (standalone) return;
    if (isRecentlyDismissed(DISMISS_KEY)) return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      setDeferredPrompt(promptEvent);
      setTimeout(() => setShowPrompt(true), 3000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    if (ios && safari && !isRecentlyDismissed(IOS_DISMISS_KEY)) {
      setTimeout(() => setShowIOSGuide(true), 4000);
    }

    if (android && chrome && !isRecentlyDismissed(ANDROID_DISMISS_KEY)) {
      setTimeout(() => setShowAndroidGuide(true), 5000);
    }

    if (!ios && !android) {
      setTimeout(() => {
        const manifestLink = document.querySelector('link[rel="manifest"]');
        if (manifestLink && "serviceWorker" in navigator) {
          setShowPrompt(true);
        }
      }, 8000);
    }

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS && isSafari) {
      toast.info(
        <div className="flex items-start gap-2 text-foreground">
          <Share className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold mb-1">Install on iOS:</p>
            <ol className="text-sm space-y-1 list-decimal list-inside">
              <li>Tap the Share button</li>
              <li>Scroll down and tap "Add to Home Screen"</li>
              <li>Tap "Add" to confirm</li>
            </ol>
          </div>
        </div>,
        { duration: 10000 },
      );
      return;
    }

    if (isAndroid && isChrome && !deferredPrompt) {
      toast.info(
        <div className="flex items-start gap-2 text-foreground">
          <MoreVertical className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold mb-1">Install on Android:</p>
            <ol className="text-sm space-y-1 list-decimal list-inside">
              <li>Tap the three dots in the top right</li>
              <li>Tap "Add to Home screen"</li>
              <li>Tap "Add" to confirm</li>
            </ol>
          </div>
        </div>,
        { duration: 10000 },
      );
      return;
    }

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
          toast.success("App installed successfully!");
          setShowPrompt(false);
        } else {
          toast.info("You can install the app anytime from your browser menu.");
        }
      } catch {
        toast.error("Failed to show install prompt. Please try again.");
      }
      setDeferredPrompt(null);
      return;
    }

    toast.info(
      <div className="text-foreground">
        <p className="font-semibold mb-1">Install this app:</p>
        <p className="text-sm">
          Look for the install option in your browser's menu (usually under
          "Install app" or "Add to Home Screen").
        </p>
      </div>,
      { duration: 8000 },
    );
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setUrlCopied(true);
      toast.success("Link copied! Share it with friends.");
      setTimeout(() => setUrlCopied(false), 3000);
    } catch {
      toast.error("Could not copy link. Please copy it manually.");
    }
  };

  const handleShareUrl = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Mawalking Radio",
          text: "🎵 Listen to live Rhumba music on Mawalking Radio! Install the app for the best experience.",
          url: appUrl,
        });
      } catch {
        // User cancelled — ignore
      }
    } else {
      handleCopyUrl();
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    markDismissed(DISMISS_KEY);
  };

  const handleIOSGuideDismiss = () => {
    setShowIOSGuide(false);
    markDismissed(IOS_DISMISS_KEY);
  };

  const handleAndroidGuideDismiss = () => {
    setShowAndroidGuide(false);
    markDismissed(ANDROID_DISMISS_KEY);
  };

  if (isStandalone) return null;

  // iOS-specific installation guide banner
  if (showIOSGuide && isIOS && isSafari) {
    return (
      <div
        className="fixed top-0 left-0 right-0 z-50 animate-in fade-in slide-in-from-top-4 duration-700"
        data-ocid="install_prompt.ios.banner"
      >
        <div className="bg-gradient-to-r from-radio-start to-radio-end text-white shadow-xl">
          <div className="max-w-4xl mx-auto px-3 py-3 xs:px-4 xs:py-4 sm:py-4">
            <div className="flex items-start gap-2 xs:gap-3">
              <div className="flex-shrink-0 mt-0.5 animate-in zoom-in duration-500 delay-300">
                <Download className="w-5 h-5 xs:w-6 xs:h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm xs:text-base sm:text-base font-bold mb-1 leading-tight text-white">
                  Install Mawalking Radio on iPhone
                </h3>
                <p className="text-xs xs:text-sm sm:text-sm opacity-95 mb-2 leading-snug text-white">
                  Add to your Home Screen for the full app experience
                </p>
                <div className="bg-white/15 backdrop-blur-sm rounded-lg p-2.5 xs:p-3 space-y-2 text-xs xs:text-sm animate-in fade-in duration-500 delay-500">
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 xs:w-6 xs:h-6 rounded-full bg-white/25 flex items-center justify-center text-xs font-bold shadow-sm text-white">
                      1
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-tight mb-1 text-white">
                        Tap the Share button
                      </p>
                      <div className="flex items-center gap-1.5 opacity-95">
                        <div className="flex-shrink-0 w-7 h-7 xs:w-8 xs:h-8 rounded-md bg-white/20 flex items-center justify-center animate-pulse">
                          <Share className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-[10px] xs:text-xs leading-tight text-white">
                          (at the bottom of Safari)
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 xs:w-6 xs:h-6 rounded-full bg-white/25 flex items-center justify-center text-xs font-bold shadow-sm text-white">
                      2
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-tight mb-1 text-white">
                        Scroll down and tap
                      </p>
                      <p className="opacity-95 leading-tight text-white">
                        "Add to Home Screen"
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 xs:w-6 xs:h-6 rounded-full bg-white/25 flex items-center justify-center text-xs font-bold shadow-sm text-white">
                      3
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-tight mb-1 text-white">
                        Tap "Add" to confirm
                      </p>
                    </div>
                  </div>
                </div>

                {/* Shareable URL section */}
                <div className="mt-3 bg-white/10 rounded-lg p-2.5 xs:p-3">
                  <p className="text-[10px] xs:text-xs text-white/80 mb-1.5 font-medium">
                    📲 Share this app with friends:
                  </p>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 text-[10px] xs:text-xs text-white font-mono truncate bg-white/10 rounded px-2 py-1">
                      {appUrl}
                    </p>
                    <button
                      type="button"
                      onClick={handleShareUrl}
                      data-ocid="install_prompt.ios.share_button"
                      className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/20 hover:bg-white/30 active:bg-white/40 transition-all duration-200 text-white text-[10px] xs:text-xs font-semibold"
                    >
                      {urlCopied ? (
                        <>
                          <Check className="w-3 h-3" /> Copied!
                        </>
                      ) : (
                        <>
                          <Share className="w-3 h-3" /> Share
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleIOSGuideDismiss}
                data-ocid="install_prompt.ios.close_button"
                aria-label="Dismiss install guide"
                className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full text-white hover:bg-white/20 active:bg-white/30 transition-all duration-200 hover:scale-110 active:scale-95"
              >
                <X className="w-4 h-4 xs:w-5 xs:h-5 text-white" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Android-specific installation guide banner
  if (showAndroidGuide && isAndroid && isChrome) {
    return (
      <div
        className="fixed top-0 left-0 right-0 z-50 animate-in fade-in slide-in-from-top-4 duration-700"
        data-ocid="install_prompt.android.banner"
      >
        <div className="bg-gradient-to-r from-radio-start to-radio-end text-white shadow-xl">
          <div className="max-w-4xl mx-auto px-3 py-3 xs:px-4 xs:py-4 sm:py-4">
            <div className="flex items-start gap-2 xs:gap-3">
              <div className="flex-shrink-0 mt-0.5 animate-in zoom-in duration-500 delay-300">
                <Download className="w-5 h-5 xs:w-6 xs:h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm xs:text-base sm:text-base font-bold mb-1 leading-tight text-white">
                  Install Mawalking Radio on Android
                </h3>
                <p className="text-xs xs:text-sm sm:text-sm opacity-95 mb-2 leading-snug text-white">
                  Add to your Home Screen for the full app experience
                </p>
                <div className="bg-white/15 backdrop-blur-sm rounded-lg p-2.5 xs:p-3 space-y-2 text-xs xs:text-sm animate-in fade-in duration-500 delay-500">
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 xs:w-6 xs:h-6 rounded-full bg-white/25 flex items-center justify-center text-xs font-bold shadow-sm text-white">
                      1
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-tight mb-1 text-white">
                        Tap the three dots
                      </p>
                      <div className="flex items-center gap-1.5 opacity-95">
                        <div className="flex-shrink-0 w-7 h-7 xs:w-8 xs:h-8 rounded-md bg-white/20 flex items-center justify-center animate-pulse">
                          <MoreVertical className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-[10px] xs:text-xs leading-tight text-white">
                          (in the top right corner)
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 xs:w-6 xs:h-6 rounded-full bg-white/25 flex items-center justify-center text-xs font-bold shadow-sm text-white">
                      2
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-tight mb-1 text-white">
                        Tap "Add to Home screen"
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 xs:w-6 xs:h-6 rounded-full bg-white/25 flex items-center justify-center text-xs font-bold shadow-sm text-white">
                      3
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-tight mb-1 text-white">
                        Tap "Add" to confirm
                      </p>
                    </div>
                  </div>
                </div>

                {/* Shareable URL section */}
                <div className="mt-3 bg-white/10 rounded-lg p-2.5 xs:p-3">
                  <p className="text-[10px] xs:text-xs text-white/80 mb-1.5 font-medium">
                    📲 Share this app with friends:
                  </p>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 text-[10px] xs:text-xs text-white font-mono truncate bg-white/10 rounded px-2 py-1">
                      {appUrl}
                    </p>
                    <button
                      type="button"
                      onClick={handleShareUrl}
                      data-ocid="install_prompt.android.share_button"
                      className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/20 hover:bg-white/30 active:bg-white/40 transition-all duration-200 text-white text-[10px] xs:text-xs font-semibold"
                    >
                      {urlCopied ? (
                        <>
                          <Check className="w-3 h-3" /> Copied!
                        </>
                      ) : (
                        <>
                          <Share className="w-3 h-3" /> Share
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAndroidGuideDismiss}
                data-ocid="install_prompt.android.close_button"
                aria-label="Dismiss install guide"
                className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full text-white hover:bg-white/20 active:bg-white/30 transition-all duration-200 hover:scale-110 active:scale-95"
              >
                <X className="w-4 h-4 xs:w-5 xs:h-5 text-white" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Generic install prompt (desktop or when beforeinstallprompt fires)
  if (showPrompt) {
    return (
      <div
        className="fixed bottom-20 left-4 right-4 z-50 animate-in fade-in slide-in-from-bottom-4 duration-500"
        data-ocid="install_prompt.generic.banner"
      >
        <div className="bg-card/95 backdrop-blur-md border border-border rounded-lg shadow-2xl p-4 max-w-md mx-auto">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <Smartphone className="w-6 h-6 text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-foreground mb-1">
                Install Mawalking Radio
              </h3>
              <p className="text-sm text-muted-foreground mb-3">
                Install the app for a better experience with offline access and
                notifications.
              </p>

              {/* Shareable URL */}
              <div className="mb-3 bg-muted/40 border border-border rounded-lg p-2.5">
                <p className="text-xs text-muted-foreground mb-1.5 font-medium">
                  Share with friends:
                </p>
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-xs text-foreground font-mono truncate">
                    {appUrl}
                  </p>
                  <button
                    type="button"
                    onClick={handleShareUrl}
                    data-ocid="install_prompt.generic.copy_button"
                    className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-accent/20 hover:bg-accent/30 transition-all duration-200 text-accent text-xs font-semibold"
                  >
                    {urlCopied ? (
                      <>
                        <Check className="w-3 h-3" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  data-ocid="install_prompt.generic.install_button"
                  className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-accent hover:bg-accent/90 text-accent-foreground font-semibold text-sm transition-all duration-200 hover:scale-105 active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  <span>Install</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  data-ocid="install_prompt.generic.dismiss_button"
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg border border-border bg-secondary text-foreground font-medium text-sm transition-all duration-200 hover:scale-105 active:scale-95 hover:bg-secondary/80"
                >
                  Not Now
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              data-ocid="install_prompt.generic.close_button"
              aria-label="Dismiss install prompt"
              className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all duration-200 hover:scale-110 active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
