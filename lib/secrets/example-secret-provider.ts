/**
 * Example in-memory secret provider — for local dev and tests only.
 * Production must use a secure provider (AWS Secrets Manager, Vault, etc.).
 * Secrets are stored in a Map; not encrypted and not persistent.
 */

import type { SecretProvider, SecretValue } from "./secret-provider.interface";

const store = new Map<string, string>(); // key = `${organizationId}:${providerId}`

function key(organizationId: string, providerId: string): string {
  return `${organizationId}:${providerId}`;
}

export class ExampleSecretProvider implements SecretProvider {
  readonly name = "example_in_memory";

  async set(organizationId: string, keyName: string, value: string): Promise<{ providerId: string }> {
    const providerId = `mem_${organizationId}_${keyName}_${Date.now()}`;
    store.set(key(organizationId, providerId), value);
    return { providerId };
  }

  async get(organizationId: string, providerId: string): Promise<SecretValue | null> {
    const value = store.get(key(organizationId, providerId));
    if (value == null) return null;
    return {
      value,
      metadata: {
        id: providerId,
        organizationId,
        key: providerId,
        providerId,
        provider: this.name,
      },
    };
  }

  async delete(organizationId: string, providerId: string): Promise<void> {
    store.delete(key(organizationId, providerId));
  }

  async exists(organizationId: string, providerId: string): Promise<boolean> {
    return store.has(key(organizationId, providerId));
  }
}
