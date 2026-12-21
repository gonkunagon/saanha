import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "./i18n/config";

// เติม /th หรือ /en ให้ URL ที่ไม่มีภาษา เช่น /kb -> /th/kb
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = locales.some(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`),
  );
  if (hasLocale) return;

  request.nextUrl.pathname = `/${defaultLocale}${pathname}`;
  return NextResponse.redirect(request.nextUrl, 308); // ย้ายถาวร ให้ Google นับคะแนนไปที่ /th
}

export const config = {
  // /admin คือหลังบ้าน ไม่มีหลายภาษา
  matcher: ["/((?!api|admin|_next|.*\\..*).*)"],
};
