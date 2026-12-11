import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const CITIZEN_PREFIXES = ["/dashboard", "/report", "/complaints", "/map", "/profile"];
const ADMIN_PREFIX = "/admin";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isCitizenRoute = CITIZEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAdminRoute = pathname.startsWith(ADMIN_PREFIX);

  if (!isCitizenRoute && !isAdminRoute) return NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !key) {
    const fallback = request.nextUrl.clone();
    fallback.pathname = "/login";
    fallback.searchParams.set("reason", "configuration");
    return NextResponse.redirect(fallback);
  }

  const response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminRoute) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle<{ role: string }>();

    if (profile?.role !== "admin") {
      const denied = request.nextUrl.clone();
      denied.pathname = "/dashboard";
      denied.search = "";
      denied.searchParams.set("denied", "admin");
      return NextResponse.redirect(denied);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/report/:path*",
    "/complaints/:path*",
    "/map/:path*",
    "/profile/:path*",
    "/admin/:path*",
  ],
};
