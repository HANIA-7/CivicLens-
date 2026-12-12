"use client";

import { useEffect } from "react";

/** Applies the saved text size on every page, including public pages. */
export function TextSizeInitialiser() {
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("civiclens-bigger-text") === "true";
      document.documentElement.dataset.biggerText = saved ? "true" : "false";
    } catch {
      // Storage blocked: keep the default size.
    }
  }, []);

  return null;
}
