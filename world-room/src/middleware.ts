import { NextRequest, NextResponse } from "next/server";
export function middleware(req: NextRequest) {
  const pass = process.env.SITE_PASSWORD;
  const [type, value] = (req.headers.get("authorization") || "").split(" ");
  if (pass && type === "Basic" && value) {
    try {
      const text = atob(value);
      if (text.slice(text.indexOf(":") + 1) === pass) return NextResponse.next();
    } catch {}
  }
  return new NextResponse("Password required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="GMC AI"' } });
}
