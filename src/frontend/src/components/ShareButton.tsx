import { Check, Copy, Share2, Smartphone, X } from "lucide-react";
import React, { useState } from "react";

interface ShareButtonProps {
  title?: string;
  text?: string;
  url?: string;
  className?: string;
}

export default function ShareButton({
  title = "Mawalking Radio",
  text = "🎵 Listen to live Rhumba music on Mawalking Radio! Install the app for the best experience.",
  url,
  className = "",
}: ShareButtonProps) {
  const [showFallback, setShowFallback] = useState(false);
  const [copied, setCopied] = useState(false);

  // Always use the current origin as the canonical app URL
  const shareUrl =
    url ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://www.mawalkingradio.app");

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text,
          url: shareUrl,
        });
      } catch {
        // User cancelled or share failed — show fallback
        setShowFallback(true);
      }
    } else {
      setShowFallback(true);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: select text manually
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleShare}
        className={`flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] rounded-lg transition-all duration-200 btn-press ${className}`}
        aria-label="Share app"
        title="Share Mawalking Radio"
      >
        <Share2 className="w-5 h-5" aria-hidden="true" />
      </button>

      {showFallback && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowFallback(false)}
          onKeyDown={(e) => e.key === "Escape" && setShowFallback(false)}
          role="presentation"
        >
          <div
            className="glass-card rounded-2xl w-full max-w-sm p-5"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="presentation"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Smartphone
                  className="w-5 h-5 text-accent"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-foreground">
                  Share & Install
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFallback(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            <p className="text-sm text-muted-foreground mb-1">
              Share this link to invite friends to listen and install the app:
            </p>
            <p className="text-xs text-muted-foreground mb-4 break-all font-mono bg-white/5 rounded-lg px-3 py-2 border border-white/10">
              {shareUrl}
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleCopy}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-accent text-accent-foreground font-semibold text-sm transition-all duration-200 btn-press hover:bg-accent/90"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Link Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    Copy Link
                  </>
                )}
              </button>

              <p className="text-center text-xs text-muted-foreground pt-1">
                Recipients can open the link in Chrome (Android) or Safari
                (iPhone) to install the app
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
