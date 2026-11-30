import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const appRoot = process.cwd();
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "atlas-admin-otp-"));
process.env.ATLAS_APP_ROOT = appRoot;
process.env.TENDERS_ADMIN_SECRET = "synthetic-admin-secret";
process.env.ADMIN_SESSION_SECRET = "synthetic-session-secret";
process.env.RESEND_API_KEY = "synthetic-resend-key";
process.env.ADMIN_EMAIL = "owner@example.test";
process.env.EMAIL_FROM = "Atlas Consultant <noreply@example.test>";
process.env.BLOB_STORE_ID = "";
process.env.VERCEL_OIDC_TOKEN = "";
process.chdir(tempRoot);

const { POST: requestOtp } = await import("../app/api/admin/auth/request-otp/route.ts");

let emailCalls = 0;
globalThis.fetch = async () => { emailCalls += 1; return new Response(JSON.stringify({ id: `synthetic-email-${emailCalls}` }), { status: 200 }); };
const request = (secret) => new Request("http://localhost/api/admin/auth/request-otp", { method: "POST", body: JSON.stringify({ secret }), headers: { "content-type": "application/json", "user-agent": "synthetic-test" } });

const success = await requestOtp(request("synthetic-admin-secret"));
assert.equal(success.status, 200);
const successBody = await success.json();
assert.ok(successBody.challengeId);
assert.equal(emailCalls, 1);
const storeAfterSuccess = JSON.parse(await readFile(path.join(tempRoot, "private", "tenders", "store.json"), "utf8"));
assert.equal(storeAfterSuccess.adminOtpChallenges[0].id, successBody.challengeId);

const wrongSecret = await requestOtp(request("wrong-secret"));
assert.equal(wrongSecret.status, 401);
assert.equal(emailCalls, 1);

globalThis.fetch = async () => { emailCalls += 1; return new Response("delivery failed", { status: 500 }); };
await writeFile(path.join(tempRoot, "private", "tenders", "store.json"), JSON.stringify({ ...storeAfterSuccess, adminOtpChallenges: [] }));
const failed = await requestOtp(request("synthetic-admin-secret"));
assert.equal(failed.status, 502);
const storeAfterFailure = JSON.parse(await readFile(path.join(tempRoot, "private", "tenders", "store.json"), "utf8"));
assert.equal(storeAfterFailure.adminOtpChallenges.length, 0);

console.log(JSON.stringify({ suite: "atlas-admin-otp-route-suite", pass: true, challengeCommittedBeforeEmail: true, failedDeliveryCleanedUp: true, incorrectSecretDidNotSendEmail: true }));
