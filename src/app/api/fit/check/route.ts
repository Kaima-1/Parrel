import { runFitCheck } from "@/lib/server/fitCheck";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return runFitCheck(req);
}
