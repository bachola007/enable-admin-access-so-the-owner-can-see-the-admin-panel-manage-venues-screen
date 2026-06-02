import type React from "react";
import { useEffect, useRef, useState } from "react";

interface TrackTitleMarqueeProps {
  title: string;
  className?: string;
  speed?: number; // pixels per second, default 50
}

/**
 * Pure CSS marquee component — right-to-left, seamless loop.
 *
 * Strategy: render TWO identical copies of the text in a flex row.
 * Animate translateX from 0% → -50%. This moves exactly one copy's
 * width, creating a perfect seamless loop with no gap or jump.
 *
 * Overflow detection: measure text width vs container width.
 * Only animates when text actually overflows the container.
 *
 * Mobile: tap to pause / tap again to resume.
 * Accessibility: pauses when prefers-reduced-motion is set.
 *
 * Works on iOS Safari and Android Chrome without JS animation loops.
 */
export default function TrackTitleMarquee({
  title,
  className = "",
  speed = 50,
}: TrackTitleMarqueeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [shouldAnimate, setShouldAnimate] = useState(false);
  const [duration, setDuration] = useState(20);
  const [isPaused, setIsPaused] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: title and speed are intentional deps
  useEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      const text = measureRef.current;
      if (!container || !text) return;

      const containerWidth = container.getBoundingClientRect().width;
      const textWidth = text.getBoundingClientRect().width;

      if (containerWidth > 0 && textWidth > containerWidth) {
        setShouldAnimate(true);
        // gap between copies = 3rem ≈ 48px
        const gap = 48;
        const totalWidth = textWidth + gap;
        // Clamp duration to 8–20s for readability
        const calculatedDuration = Math.max(
          8,
          Math.min(20, totalWidth / speed),
        );
        setDuration(calculatedDuration);
      } else {
        setShouldAnimate(false);
      }
    };

    // Measure after paint
    const raf = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [title, speed]);

  // Reset pause when title changes
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional reset on title change
  useEffect(() => {
    setIsPaused(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  const handleTogglePause = () => {
    if (shouldAnimate) {
      setIsPaused((p) => !p);
    }
  };

  const playState = isPaused ? "paused" : "running";

  return (
    <div
      ref={containerRef}
      className={`marquee-container ${className}`}
      aria-label={title}
      onClick={handleTogglePause}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleTogglePause();
      }}
      role={shouldAnimate ? "button" : undefined}
      tabIndex={shouldAnimate ? 0 : undefined}
      title={
        shouldAnimate
          ? isPaused
            ? "Tap to resume"
            : "Tap to pause"
          : undefined
      }
      style={{ cursor: shouldAnimate ? "pointer" : "default" }}
    >
      {/* Hidden measurement span — always rendered, used to detect overflow */}
      <span
        ref={measureRef}
        className="absolute invisible pointer-events-none whitespace-nowrap"
        aria-hidden="true"
        style={{ top: "-9999px", left: "-9999px", position: "fixed" }}
      >
        {title}
      </span>

      {shouldAnimate ? (
        <div
          className="marquee-track"
          style={
            {
              "--marquee-duration": `${duration}s`,
              animationPlayState: playState,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <span className="marquee-item">{title}</span>
          <span className="marquee-item">{title}</span>
        </div>
      ) : (
        <span className="block truncate whitespace-nowrap">{title}</span>
      )}
    </div>
  );
}
