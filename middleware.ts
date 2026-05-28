import { createMiddlewareClient } from "@supabase/auth-helpers-nextjs";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { Database } from "@/types/database";

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const supabase = createMiddlewareClient<Database>({ req, res });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { pathname } = req.nextUrl;

  // Redirect logged-in users away from auth pages
  if (session && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/discover", req.url));
  }

  // Protect /bookings and /profile
  if (!session && (pathname.startsWith("/bookings") || pathname.startsWith("/profile"))) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Protect all /provider/* routes
  if (pathname.startsWith("/provider")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // Check provider role
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .single();

    if (!profile || profile.role !== "provider") {
      return NextResponse.redirect(new URL("/discover", req.url));
    }
  }

  return res;
}

export const config = {
  matcher: [
    "/provider/:path*",
    "/bookings/:path*",
    "/profile/:path*",
    "/login",
    "/signup",
  ],
};
