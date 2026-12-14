"use client";

import { useEffect, useRef } from "react";

/** Écoute un événement UI SDK (ils ne remontent pas) sur l'élément référencé. */
export function useUiEvent<T = unknown>(event: string, handler: (detail: T, e: CustomEvent<T>) => void) {
  const ref = useRef<HTMLElement>(null);
  const saved = useRef(handler);
  useEffect(() => {
    saved.current = handler;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fn = (e: Event) => saved.current((e as CustomEvent<T>).detail, e as CustomEvent<T>);
    el.addEventListener(event, fn);
    return () => el.removeEventListener(event, fn);
  }, [event]);
  return ref;
}
