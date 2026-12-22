import { checkFit } from "@/lib/server/fitCheck";
export const runtime = "nodejs";
export async function POST(req: Request) { return checkFit(req); }
