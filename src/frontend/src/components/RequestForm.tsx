import { Music, Send, X } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { useActor } from "../hooks/useActor";

interface RequestFormProps {
  onClose: () => void;
}

type RequestType = "song" | "artist" | "show";

export default function RequestForm({ onClose }: RequestFormProps) {
  const { actor } = useActor();
  const [requestType, setRequestType] = useState<RequestType>("song");
  const [songTitle, setSongTitle] = useState("");
  const [artistName, setArtistName] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) {
      setSubmitError("Backend not available. Please try again later.");
      return;
    }

    const requestText = [
      `Type: ${requestType}`,
      songTitle && `Song: ${songTitle}`,
      artistName && `Artist: ${artistName}`,
      message && `Message: ${message}`,
    ]
      .filter(Boolean)
      .join(" | ");

    setSubmitting(true);
    setSubmitError(null);
    try {
      await actor.saveRequest(requestText);
      setSubmitted(true);
      setTimeout(onClose, 2000);
    } catch {
      setSubmitError("Failed to send request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      role="presentation"
    >
      <div
        className="glass-card rounded-2xl w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        role="presentation"
        data-ocid="request_form.dialog"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <Music className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">
              Request a Song
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-ocid="request_form.close_button"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {submitted ? (
          <div
            className="px-5 py-8 text-center"
            data-ocid="request_form.success_state"
          >
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-3">
              <Send className="w-6 h-6 text-primary" />
            </div>
            <p className="text-foreground font-semibold mb-1">Request Sent!</p>
            <p className="text-muted-foreground text-sm">
              We'll try to play it soon.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
            {/* Request Type */}
            <div>
              <span className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Request Type
              </span>
              <div className="flex gap-2">
                {(["song", "artist", "show"] as RequestType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setRequestType(type)}
                    data-ocid={`request_form.type.${type}`}
                    aria-pressed={requestType === type}
                    className={`
                        flex-1 min-h-[44px] rounded-lg text-sm font-medium capitalize transition-all duration-200 btn-press
                        ${
                          requestType === type
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80"
                        }
                      `}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Song Title */}
            <div>
              <label
                htmlFor="song-title"
                className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5"
              >
                Song Title
              </label>
              <input
                id="song-title"
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder="Enter song title..."
                data-ocid="request_form.song_title.input"
                className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Artist Name */}
            <div>
              <label
                htmlFor="artist-name"
                className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5"
              >
                Artist Name
              </label>
              <input
                id="artist-name"
                type="text"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="Enter artist name..."
                data-ocid="request_form.artist_name.input"
                className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Message */}
            <div>
              <label
                htmlFor="request-message"
                className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5"
              >
                Message (optional)
              </label>
              <textarea
                id="request-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Any special message..."
                rows={2}
                data-ocid="request_form.message.textarea"
                className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />
            </div>

            {/* Error */}
            {submitError && (
              <div
                className="text-xs text-destructive"
                data-ocid="request_form.error_state"
              >
                {submitError}
              </div>
            )}

            {/* Submit */}
            <div className="flex gap-3 pt-1 pb-1">
              <button
                type="button"
                onClick={onClose}
                data-ocid="request_form.cancel_button"
                className="flex-1 min-h-[44px] rounded-xl bg-secondary text-muted-foreground font-semibold text-sm hover:text-foreground hover:bg-secondary/80 transition-all duration-200 btn-press"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || (!songTitle && !artistName)}
                data-ocid="request_form.submit_button"
                className="flex-1 min-h-[44px] rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all duration-200 btn-press disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <span
                    className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <>
                    <Send className="w-4 h-4" aria-hidden="true" />
                    Send
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
