import assert from "node:assert/strict";
import { createDecipheriv, pbkdf2Sync } from "node:crypto";
import test from "node:test";
import { encryptContent } from "../src/utils/crypto-utils";

const PBKDF2_ITERATIONS = 100000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

function decryptPayload(base64Payload: string, password: string): string {
	const raw = Buffer.from(base64Payload, "base64");
	const salt = raw.subarray(0, SALT_LENGTH);
	const iv = raw.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
	const authTag = raw.subarray(
		SALT_LENGTH + IV_LENGTH,
		SALT_LENGTH + IV_LENGTH + TAG_LENGTH,
	);
	const ciphertext = raw.subarray(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);

	const key = pbkdf2Sync(
		password,
		salt,
		PBKDF2_ITERATIONS,
		KEY_LENGTH,
		"sha256",
	);
	const decipher = createDecipheriv("aes-256-gcm", key, iv);
	decipher.setAuthTag(authTag);
	return Buffer.concat([
		decipher.update(ciphertext),
		decipher.final(),
	]).toString("utf8");
}

test("encryptContent generates unique 16-byte salt and 12-byte IV on every call", () => {
	const password = "example-post-password";
	const slug = "private-draft-post";
	const html1 = "<p>Revision 1: secret note alpha</p>";
	const html2 = "<p>Revision 2: secret note bravo</p>";

	const out1 = Buffer.from(encryptContent(html1, password, slug), "base64");
	const out2 = Buffer.from(encryptContent(html2, password, slug), "base64");

	const salt1 = out1.subarray(0, SALT_LENGTH).toString("hex");
	const salt2 = out2.subarray(0, SALT_LENGTH).toString("hex");
	const iv1 = out1
		.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH)
		.toString("hex");
	const iv2 = out2
		.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH)
		.toString("hex");

	assert.equal(salt1.length, SALT_LENGTH * 2);
	assert.equal(salt2.length, SALT_LENGTH * 2);
	assert.equal(iv1.length, IV_LENGTH * 2);
	assert.equal(iv2.length, IV_LENGTH * 2);
	assert.notEqual(salt1, salt2);
	assert.notEqual(iv1, iv2);
});

test("encryptContent preserves base64(salt[16] + iv[12] + authTag[16] + ciphertext) decryption layout", () => {
	const password = "test-secret-password";
	const plaintext =
		"<article><h1>Private Post</h1><p>Hello 世界!</p></article>";

	const encoded = encryptContent(plaintext, password);
	assert.equal(decryptPayload(encoded, password), plaintext);
	assert.throws(() => decryptPayload(encoded, "wrong-password"));
});
