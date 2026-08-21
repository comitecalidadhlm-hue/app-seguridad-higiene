import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type CookieToSet = {
  name: string;
  value: string;
  options?: {
    domain?: string;
    path?: string;
    expires?: Date;
    httpOnly?: boolean;
    maxAge?: number;
    sameSite?: boolean | "lax" | "strict" | "none";
    secure?: boolean;
  };
};

export async function middleware(request: NextRequest) {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      console.error(
        "Middleware: faltan variables de entorno de Supabase."
      );

      return NextResponse.next();
    }

    let response = NextResponse.next({
      request,
    });

    const supabase = createServerClient(
      supabaseUrl,
      supabaseKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },

          setAll(
            cookiesToSet: CookieToSet[]
          ) {
            cookiesToSet.forEach(
              ({ name, value }) => {
                request.cookies.set(
                  name,
                  value
                );
              }
            );

            response = NextResponse.next({
              request,
            });

            cookiesToSet.forEach(
              ({
                name,
                value,
                options,
              }) => {
                response.cookies.set(
                  name,
                  value,
                  options
                );
              }
            );
          },
        },
      }
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      console.error(
        "Middleware - error al obtener usuario:",
        userError.message
      );
    }

    const pathname =
      request.nextUrl.pathname;

    const rutaPrivada =
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/clientes") ||
      pathname.startsWith("/usuarios") ||
      pathname.startsWith("/configuracion");

    if (
      !user &&
      rutaPrivada
    ) {
      const url =
        request.nextUrl.clone();

      url.pathname = "/login";

      return NextResponse.redirect(
        url
      );
    }

    if (
      user &&
      pathname === "/login"
    ) {
      const url =
        request.nextUrl.clone();

      url.pathname =
        "/dashboard";

      return NextResponse.redirect(
        url
      );
    }

    return response;
  } catch (error) {
    console.error(
      "Error inesperado en middleware:",
      error
    );

    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/clientes/:path*",
    "/usuarios/:path*",
    "/configuracion/:path*",
    "/login",
  ],
};