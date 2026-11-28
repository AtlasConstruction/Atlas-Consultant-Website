import { del, get, put } from "@vercel/blob";

export const isBlobStorageConfigured = Boolean(process.env.BLOB_STORE_ID && (process.env.VERCEL === "1" || process.env.VERCEL_OIDC_TOKEN || process.env.BLOB_READ_WRITE_TOKEN));

export async function readPrivateBlob(pathname: string) {
  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200) return null;
  return { stream: result.stream, contentType: result.blob.contentType };
}

export async function writePrivateBlob(pathname: string, body: string | Blob | ArrayBuffer | Buffer | ReadableStream<Uint8Array>, contentType: string) {
  await put(pathname, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType });
}

export async function deletePrivateBlob(pathname: string) {
  await del(pathname);
}
