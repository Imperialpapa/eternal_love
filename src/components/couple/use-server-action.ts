import { useState } from "react";
import { toServerError, type ServerError } from "@/lib/sync/api";

/** 서버에 묻는 동안 다시 누르지 못하게 하고, 실패하면 이유를 남긴다. */
export function useServerAction() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ServerError | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (err) {
      setProblem(toServerError(err));
    } finally {
      setBusy(false);
    }
  };

  return { busy, problem, run };
}
