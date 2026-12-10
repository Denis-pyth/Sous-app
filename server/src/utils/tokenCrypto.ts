import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const rawSecret = (
    process.env.TOKEN_ENCRYPTION_KEY ||
    process.env.AUTH_SECRET ||
    ''
  ).trim();

  if (!rawSecret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'TOKEN_ENCRYPTION_KEY (or AUTH_SECRET) must be set in production to encrypt OAuth tokens.'
      );
    }
    return crypto
      .createHash('sha256')
      .update('development_token_encryption_key_change_in_production')
      .digest();
  }

  return crypto.createHash('sha256').update(rawSecret).digest();
}

/**
 * Encrypts a sensitive OAuth token for at-rest storage in PostgreSQL using AES-256-GCM.
 * Format: enc:v1:<iv_base64url>.<authTag_base64url>.<ciphertext_base64url>
 */
export function encryptToken(plaintext: string): string {
  if (!plaintext) return plaintext;
  if (plaintext.startsWith(PREFIX)) return plaintext;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

/**
 * Decrypts a token stored in PostgreSQL.
 * Gracefully returns legacy unencrypted tokens if they lack the enc:v1: prefix
 * (allowing zero-downtime migration of existing rows).
 */
export function decryptToken(stored: string): string {
  if (!stored) return stored;
  if (!stored.startsWith(PREFIX)) {
    return stored;
  }

  const parts = stored.slice(PREFIX.length).split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted token payload.');
  }

  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(dataB64, 'base64url');

  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
