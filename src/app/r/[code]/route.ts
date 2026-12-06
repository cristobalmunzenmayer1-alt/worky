import { NextResponse, type NextRequest } from "next/server";
import { cleanRef } from "@/lib/referral";

/** Enlace corto de invitación: /r/ABC123 → /registro?ref=ABC123 */
export function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  return params.then(({ code }) => {
    const ref = cleanRef(code);
    const url = new URL(ref ? `/registro?ref=${ref}` : "/registro", req.url);
    return NextResponse.redirect(url);
  });
}
