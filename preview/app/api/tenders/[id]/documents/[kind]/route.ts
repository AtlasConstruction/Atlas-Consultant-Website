import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { documentPath, readStore, safeId, verifyAccessToken } from "@/lib/tenders-server";
import { isBlobStorageConfigured, readPrivateBlob } from "@/lib/tender-storage";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string; kind: string }> }) {
  return NextResponse.json({ error: "This document route has been retired. Complete the tender purchase to access documents." }, { status: 410 });
}
