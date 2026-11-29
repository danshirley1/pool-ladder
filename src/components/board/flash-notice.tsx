"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * A one-off `?notice=` message. The inline Alert is there for first paint and no-JS, with no live
 * role so it isn't read out twice; the toast (a live region) does the announcing, once per notice.
 * The `notice` param is then dropped from the URL so a refresh doesn't repeat it.
 */
export function FlashNotice({ message }: { message: string }) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    toast.success(message);
    const url = new URL(window.location.href);
    if (url.searchParams.has("notice")) {
      url.searchParams.delete("notice");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [message]);

  return (
    <Alert role="none" className="mb-4 border-brass/60 bg-brass/15 text-cream">
      <CircleCheck aria-hidden className="text-brass" />
      <AlertDescription className="font-medium text-cream">{message}</AlertDescription>
    </Alert>
  );
}
