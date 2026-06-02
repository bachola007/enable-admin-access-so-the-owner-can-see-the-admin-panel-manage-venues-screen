import { useEffect, useLayoutEffect, useState } from "react";

interface MarqueeMeasurements {
  shouldAnimate: boolean;
  duration: number;
  distance: string;
  gap: number;
  remountKey: string;
}

/**
 * Custom hook that measures container/text widths, determines overflow,
 * and computes marquee CSS custom properties for seamless left-to-right scrolling.
 * The distance is the pixel offset for one full "unit" (textWidth + gap),
 * which when applied as translateX produces a seamless loop with two text copies.
 */
export function useMarqueeMeasurements(
  container: HTMLElement | null,
  text: HTMLElement | null,
  textContent: string,
  speedPxPerSecond = 50,
): MarqueeMeasurements {
  const [measurements, setMeasurements] = useState<MarqueeMeasurements>({
    shouldAnimate: false,
    duration: 10,
    distance: "0px",
    gap: 48,
    remountKey: "0",
  });

  const computeMeasurements = (
    containerEl: HTMLElement,
    textEl: HTMLElement,
  ): MarqueeMeasurements | null => {
    const containerWidth =
      containerEl.getBoundingClientRect().width || containerEl.clientWidth;
    const textWidth =
      textEl.getBoundingClientRect().width || textEl.scrollWidth;

    if (containerWidth === 0 || textWidth === 0) {
      return null;
    }

    const hasOverflow = textWidth > containerWidth;

    if (!hasOverflow) {
      return {
        shouldAnimate: false,
        duration: 10,
        distance: "0px",
        gap: 48,
        remountKey: `${textContent}-no-overflow`,
      };
    }

    // Gap between the two text copies (px)
    const gap = 48;
    // Total distance to translate = one text width + gap
    // This moves exactly one "unit" so the second copy seamlessly replaces the first
    const totalDistance = textWidth + gap;
    const distance = `-${totalDistance}px`;

    // Duration based on speed — clamp to a reasonable range
    const calculatedDuration = totalDistance / speedPxPerSecond;
    const clampedDuration = Math.max(4, Math.min(60, calculatedDuration));

    const remountKey = `${textContent}-${Math.round(containerWidth)}-${Math.round(textWidth)}-${Math.round(clampedDuration)}`;

    return {
      shouldAnimate: true,
      duration: clampedDuration,
      distance,
      gap,
      remountKey,
    };
  };

  // Layout effect: synchronous measurement after DOM paint
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional deps for remeasure triggers
  useLayoutEffect(() => {
    let rafId: number | null = null;
    let retryTimeoutId: ReturnType<typeof setTimeout> | null = null;
    let retryAttempts = 0;
    const MAX_RETRIES = 15;

    const tryMeasure = () => {
      if (!container || !text) {
        if (retryAttempts < MAX_RETRIES) {
          retryAttempts++;
          retryTimeoutId = setTimeout(() => {
            rafId = requestAnimationFrame(tryMeasure);
          }, 50);
        }
        return;
      }

      const result = computeMeasurements(container, text);

      if (result === null) {
        // Zero dimensions — retry
        if (retryAttempts < MAX_RETRIES) {
          retryAttempts++;
          retryTimeoutId = setTimeout(() => {
            rafId = requestAnimationFrame(tryMeasure);
          }, 50);
        }
        return;
      }

      setMeasurements((prev) => {
        if (
          prev.shouldAnimate === result.shouldAnimate &&
          prev.duration === result.duration &&
          prev.distance === result.distance &&
          prev.gap === result.gap &&
          prev.remountKey === result.remountKey
        ) {
          return prev;
        }
        return result;
      });
    };

    rafId = requestAnimationFrame(tryMeasure);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (retryTimeoutId !== null) clearTimeout(retryTimeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textContent, container, text, speedPxPerSecond]);

  // Separate effect for resize/orientation observers
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional deps for remeasure triggers
  useEffect(() => {
    if (!container || !text) return;

    let rafId: number | null = null;

    const scheduleRemeasure = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!container || !text) return;
        const result = computeMeasurements(container, text);
        if (result === null) return;

        setMeasurements((prev) => {
          if (
            prev.shouldAnimate === result.shouldAnimate &&
            prev.duration === result.duration &&
            prev.distance === result.distance &&
            prev.gap === result.gap &&
            prev.remountKey === result.remountKey
          ) {
            return prev;
          }
          return result;
        });
      });
    };

    let containerObserver: ResizeObserver | null = null;
    let textObserver: ResizeObserver | null = null;

    try {
      containerObserver = new ResizeObserver(scheduleRemeasure);
      textObserver = new ResizeObserver(scheduleRemeasure);
      containerObserver.observe(container);
      textObserver.observe(text);
    } catch {
      // ResizeObserver not available
    }

    window.addEventListener("resize", scheduleRemeasure);
    window.addEventListener("orientationchange", scheduleRemeasure);

    // Re-measure after fonts are ready
    if ("fonts" in document) {
      document.fonts.ready.then(() => {
        setTimeout(scheduleRemeasure, 100);
      });
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      containerObserver?.disconnect();
      textObserver?.disconnect();
      window.removeEventListener("resize", scheduleRemeasure);
      window.removeEventListener("orientationchange", scheduleRemeasure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textContent, container, text, speedPxPerSecond]);

  return measurements;
}
