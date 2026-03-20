/**
 * Secret provider abstraction — store and retrieve secrets securely.
 * Raw secrets are NEVER stored in our DB; only references (e.g. provider ID).
 * Implementations: AwsSecretsManagerProvider, VaultProvider, EncryptedDbProvider.
 */

export interface SecretMetadata {
  id: string;
  organizationId: string;
  key: string; // User-facing name, e.g. OPENAI_API_KEY
  providerId: string; // External ID (ARN, path, etc.)
  provider: string;
}

/** Result of get: value is only in memory; never log or persist */
export interface SecretValue {
  value: string;
  metadata: SecretMetadata;
}

export interface SecretProvider {
  readonly name: string;

  /**
   * Store a secret. Returns the provider ID to store in our DB (Secret.providerId).
   * Our DB stores only: organizationId, key, providerId, provider.
   */
  set(organizationId: string, key: string, value: string): Promise<{ providerId: string }>;

  /**
   * Retrieve secret by provider ID. Caller must not log or expose the value.
   */
  get(organizationId: string, providerId: string): Promise<SecretValue | null>;

  /**
   * Delete secret from provider.
   */
  delete(organizationId: string, providerId: string): Promise<void>;

  /**
   * Check existence without returning value.
   */
  exists?(organizationId: string, providerId: string): Promise<boolean>;
}
