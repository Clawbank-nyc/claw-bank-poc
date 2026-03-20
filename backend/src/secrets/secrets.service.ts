import { Injectable } from '@nestjs/common';

/** Stores only metadata + providerId; value is in secret provider */
const secretRefs = new Map<string, { id: string; organizationId: string; key: string; providerId: string; provider: string }>();

@Injectable()
export class SecretsService {
  create(organizationId: string, key: string, value: string) {
    // In production: call SecretProvider.set(); never store value in DB
    const providerId = `sec_${organizationId}_${key}_${Date.now()}`;
    const id = providerId;
    secretRefs.set(`${organizationId}:${id}`, { id, organizationId, key, providerId, provider: 'example' });
    return { id, key, providerId }; // Never return value
  }

  list(organizationId: string) {
    return Array.from(secretRefs.values()).filter((s) => s.organizationId === organizationId).map((s) => ({ id: s.id, key: s.key }));
  }

  delete(organizationId: string, id: string) {
    const k = `${organizationId}:${id}`;
    if (!secretRefs.has(k)) throw new Error('Secret not found');
    secretRefs.delete(k);
    return { deleted: id };
  }
}
