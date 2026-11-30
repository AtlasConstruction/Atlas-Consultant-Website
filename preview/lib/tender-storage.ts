import { del, get, put } from "@vercel/blob";

export const isBlobStorageConfigured = Boolean(process.env.BLOB_STORE_ID && (process.env.VERCEL === "1" || process.env.VERCEL_OIDC_TOKEN || process.env.BLOB_READ_WRITE_TOKEN));

function normalizeEtag(etag: string) {
  return etag.trim().replace(/^W\//, "").replace(/^"(.*)"$/, "$1");
}

export async function readPrivateBlob(pathname: string) {
  const result = await get(pathname, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return { stream: result.stream, contentType: result.blob.contentType, etag: normalizeEtag(result.blob.etag) };
}

export async function writePrivateBlob(pathname: string, body: string | Blob | ArrayBuffer | Buffer | ReadableStream<Uint8Array>, contentType: string, options: { ifMatch?: string; ifNoneMatch?: string } = {}) {
  await put(pathname, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType, ...options });
}

export async function deletePrivateBlob(pathname: string) {
  await del(pathname);
}
