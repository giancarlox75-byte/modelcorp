import { NextResponse, type NextRequest } from "next/server";
import { INVITE_COOKIE } from "@/config/growth";

/** A friend's invitation: remembered for a month, until they open an account. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const response = NextResponse.redirect(new URL("/?from=friend", process.env.NEXT_PUBLIC_SITE_URL || request.url));
  if (/^[a-z0-9]{8}$/.test(code)) response.cookies.set(INVITE_COOKIE, code, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", maxAge: 30 * 86400, path: "/" });
  return response;
}
