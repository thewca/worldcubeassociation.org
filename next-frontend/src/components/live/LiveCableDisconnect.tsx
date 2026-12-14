"use client";

import { useEffect } from "react";
import { liveCable } from "@/lib/websocket/anycable";

export default function LiveCableDisconnect() {
  // This is a cleanup function so the cable will definitely disconnect on unmount
  useEffect(() => () => liveCable.disconnect(), []);

  return null;
}
