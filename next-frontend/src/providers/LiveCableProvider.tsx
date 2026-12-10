"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { type Consumer, createConsumer } from "@rails/actioncable";

const LiveCableContext = createContext<Consumer | undefined>(undefined);

export function LiveCableProvider({ children }: { children: ReactNode }) {
  // Creating a consumer doesn't connect yet, the first subscription does
  const [cable] = useState(() =>
    createConsumer(process.env.NEXT_PUBLIC_WEBSOCKET_URL),
  );

  // Unsubscribing leaves the socket open, so it has to be closed explicitly
  useEffect(() => () => cable.disconnect(), [cable]);

  return (
    <LiveCableContext.Provider value={cable}>
      {children}
    </LiveCableContext.Provider>
  );
}

export function useLiveCable() {
  const context = useContext(LiveCableContext);
  if (context === undefined) {
    throw new Error("useLiveCable must be used within a LiveCableProvider");
  }
  return context;
}
