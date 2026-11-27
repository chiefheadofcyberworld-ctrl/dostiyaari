"use client";

import { usePresence } from "@/app/_components/presence-provider";

export function OnlineDot({ userId }: { userId: string }) {
  const { isOnline } = usePresence();
  if (!isOnline(userId)) return null;
  return <span className="inline-block w-2.5 h-2.5 bg-green-500 rounded-full ml-2" />;
}
