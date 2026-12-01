import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const ENCRYPTION_VERSION = 1;

export interface EncryptedCredential {
  version: number;
  ciphertext: string;
  iv: string;
  authTag: string;
}

// Retrieve and validate the encryption key.

const getEncryptionKey = (): Buffer => {
  const key = process.env.CREDENTIAL_ENCRYPTION_KEY;

  if (!key) {
    throw new Error(
      "Credential encryption key is not configured."
    );
  }

  if (!/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error(
      "Credential encryption key must contain 64 hexadecimal characters."
    );
  }

  const decodedKey = Buffer.from(key, "hex");

  if (decodedKey.length !== KEY_LENGTH) {
    throw new Error(
      "Invalid credential encryption key length."
    );
  }

  return decodedKey;
};

// Validate hexadecimal data before decoding.

const decodeHex = (
  value: string,
  expectedLength?: number
): Buffer => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length % 2 !== 0 ||
    !/^[a-fA-F0-9]+$/.test(value)
  ) {
    throw new Error("Invalid encrypted credential format.");
  }

  const buffer = Buffer.from(value, "hex");

  if (
    expectedLength !== undefined &&
    buffer.length !== expectedLength
  ) {
    throw new Error("Invalid encrypted credential length.");
  }

  return buffer;
};

// Encrypt credential information.

export const encryptCredential = (
  credential: Record<string, unknown>,
  context: string
): EncryptedCredential => {
  const key = getEncryptionKey();

  if (!context.trim()) {
    throw new Error("Encryption context is required.");
  }

  // Generate a unique random initialization vector.

  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(
    ALGORITHM,
    key,
    iv,
    {
      authTagLength: AUTH_TAG_LENGTH,
    }
  );

  // Bind the encrypted credential to its context.

  cipher.setAAD(
    Buffer.from(context, "utf8")
  );

  const plaintext = JSON.stringify(credential);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    version: ENCRYPTION_VERSION,
    ciphertext: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
  };
};

// Decrypt credential information.

export const decryptCredential = (
  encrypted: EncryptedCredential,
  context: string
): Record<string, unknown> => {
  try {
    if (encrypted.version !== ENCRYPTION_VERSION) {
      throw new Error("Unsupported encryption version.");
    }

    if (!context.trim()) {
      throw new Error("Encryption context is required.");
    }

    const key = getEncryptionKey();

    const iv = decodeHex(
      encrypted.iv,
      IV_LENGTH
    );

    const authTag = decodeHex(
      encrypted.authTag,
      AUTH_TAG_LENGTH
    );

    const ciphertext = decodeHex(
      encrypted.ciphertext
    );

    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      iv,
      {
        authTagLength: AUTH_TAG_LENGTH,
      }
    );

    decipher.setAAD(
      Buffer.from(context, "utf8")
    );

    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    const credential: unknown = JSON.parse(
      decrypted.toString("utf8")
    );

    if (
      credential === null ||
      typeof credential !== "object" ||
      Array.isArray(credential)
    ) {
      throw new Error("Invalid credential payload.");
    }

    return credential as Record<string, unknown>;

  } catch {
    // Never expose cryptographic details or secret values.

    throw new Error(
      "Unable to decrypt credential securely."
    );
  }
};

// Verify encryption key configuration.

export const validateEncryptionConfiguration =
  (): void => {
    getEncryptionKey();
  };