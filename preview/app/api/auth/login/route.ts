import { NextResponse } from "next/server";
import { cleanText, createUserSession, readStore, verifyPassword } from "@/lib/tenders-server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const email = cleanText(body.email, 160).toLowerCase(), password = typeof body.password === "string" ? body.password : "";
  const user = (await readStore()).users.find((item) => item.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  if (user.status !== "approved") return NextResponse.json({ status: user.status, error: user.status === "pending" ? "Your registration is awaiting administrator approval." : `Your account is currently ${user.status}.` }, { status: 403 });
  const response = NextResponse.json({ user: { id: user.id, companyName: user.companyName, contactPersonName: user.contactPersonName, email: user.email, status: user.status } });
  response.cookies.set("atlas_user_session", createUserSession(user.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 7 });
  return response;
}
