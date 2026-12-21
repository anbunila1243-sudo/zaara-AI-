import { useCallback, useEffect, useRef, useState } from "react";

const PAUSE_SCROLL_THRESHOLD_PX = 120;

export function useAutoScroll(messagesLength, thinking) {
  const scrollRef = useRef(null);
  const pausedRef = useRef(false);
  const prevCountRef = useRef(messagesLength);
  const [paused, setPaused] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nextPaused = distanceFromBottom > PAUSE_SCROLL_THRESHOLD_PX;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (!nextPaused) {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    if (messagesLength === 0) {
      prevCountRef.current = 0;
      pausedRef.current = false;
      setPaused(false);
      setUnreadCount(0);
      return;
    }

    const delta = messagesLength - prevCountRef.current;
    prevCountRef.current = messagesLength;

    if (pausedRef.current) {
      if (delta > 0) {
        setUnreadCount((prev) => prev + delta);
      }
      return;
    }

    scrollRef.current?.scrollTo?.({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messagesLength, thinking]);

  const jumpToLatest = useCallback(() => {
    pausedRef.current = false;
    setPaused(false);
    setUnreadCount(0);
    scrollRef.current?.scrollTo?.({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  return { scrollRef, paused, unreadCount, handleScroll, jumpToLatest };
}
