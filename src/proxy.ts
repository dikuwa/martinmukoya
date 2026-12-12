import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isFinanceHostingerStaging, resolveFinanceStagingSiteSlug } from "@/lib/hostinger-finance-staging";

export function proxy(request: NextRequest) {
  if (isFinanceHostingerStaging() && !resolveFinanceStagingSiteSlug(request.headers.get("host"))) {
    return new NextResponse(null, {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" }
    });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
