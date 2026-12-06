import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { computeAccess, isAlwaysAllowed } from "@/lib/access";
import type { Subscription } from "@/lib/types";

const PUBLIC_PATHS = ["/", "/login", "/registro", "/recuperar", "/auth", "/configurar", "/terminos", "/privacidad", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/instalar", "/r", "/manifest.webmanifest", "/sw.js"];
const AUTH_PAGES = ["/login", "/registro", "/recuperar"];

const isPublic = (p: string) => PUBLIC_PATHS.some((x) => (x === "/" ? p === "/" : p === x || p.startsWith(x + "/")));

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const path = request.nextUrl.pathname;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", path);

  // Sin Supabase configurado: las rutas privadas muestran la guía de configuración.
  if (!url || !key) {
    if (isPublic(path)) return NextResponse.next({ request: { headers: requestHeaders } });
    return NextResponse.redirect(new URL("/configurar", request.url));
  }

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  if (!user && !isPublic(path)) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }

  if (user && AUTH_PAGES.includes(path)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Control de acceso por suscripción en rutas privadas (se evalúa en cada navegación).
  if (user && !isPublic(path) && !isAlwaysAllowed(path)) {
    const { data } = await supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle();
    const days = Number(process.env.TRIAL_DAYS ?? 7);
    const access = computeAccess((data ?? null) as Subscription | null, user.created_at, Number.isFinite(days) ? days : 7);
    // Los administradores nunca quedan bloqueados.
    if (access.kind === "locked" && !(await supabase.rpc("is_admin")).data) {
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Suscripción requerida" }, { status: 402 });
      }
      return NextResponse.redirect(new URL("/suscripcion?estado=requerida", request.url));
    }
  }

  return response;
}
