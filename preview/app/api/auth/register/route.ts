import { NextResponse } from "next/server";
import { cleanText, hashPassword, readStore, writeStore } from "@/lib/tenders-server";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const companyName = cleanText(body.companyName, 160), contactPersonName = cleanText(body.contactPersonName, 120), mobileNumber = cleanText(body.mobileNumber, 30), email = cleanText(body.email, 160).toLowerCase(), address = cleanText(body.address, 240), password = typeof body.password === "string" ? body.password : "";
  if (!companyName || !contactPersonName || !mobileNumber || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) return NextResponse.json({ error: "Company, contact person, mobile, valid email and a password of at least 8 characters are required." }, { status: 400 });
  const store = await readStore();
  if (store.users.some((user) => user.email === email)) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  store.users.push({ id: randomUUID(), companyName, contactPersonName, mobileNumber, email, address, passwordHash: hashPassword(password), status: "approved", approvedAt: new Date().toISOString(), createdAt: new Date().toISOString() });
  await writeStore(store);
  return NextResponse.json({ message: "Your account has been created. You can now submit manual UPI payment references for tender access." }, { status: 201 });
}
