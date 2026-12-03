"use client";

import { useEffect } from "react";
import { CARRY_KEYS, CARRY_URL } from "@/lib/carry";

const DONE = "dsa-studio-carried";
const PROGRESS = CARRY_KEYS[0];

/**
 * Once per browser, copies progress saved without an account on the old address
 * (dsa.diljotsingh.com) into this one, through the old host's /carry/ page in a
 * hidden frame. Skipped when this browser already has progress here. Never
 * overwrites anything already saved here.
 */
export default function CarryOver() {
  useEffect(() => {
    try {
      if (localStorage.getItem(DONE)) return;
      if (localStorage.getItem(PROGRESS)) {
        localStorage.setItem(DONE, new Date().toISOString());
        return;
      }
    } catch {
      return; // storage blocked: nothing to carry into
    }

    const origin = new URL(CARRY_URL).origin;
    const frame = document.createElement("iframe");
    frame.src = CARRY_URL;
    frame.title = "Copying your saved progress";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";

    const finish = () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      frame.remove();
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frame.contentWindow) return;
      const data = e.data as { type?: string; items?: Record<string, unknown> } | null;
      if (data?.type !== "dsa-carry" || !data.items) return;
      finish();
      let copied = false;
      try {
        for (const key of CARRY_KEYS) {
          const value = data.items[key];
          if (typeof value === "string" && localStorage.getItem(key) === null) {
            localStorage.setItem(key, value);
            copied = true;
          }
        }
        localStorage.setItem(DONE, new Date().toISOString());
      } catch {
        return;
      }
      // The progress store and banners read storage when the page loads.
      if (copied) window.location.reload();
    };
    // If the old host doesn't answer, try again on a later visit.
    const timer = window.setTimeout(finish, 10000);
    window.addEventListener("message", onMessage);
    document.body.appendChild(frame);
    return finish;
  }, []);

  return null;
}
