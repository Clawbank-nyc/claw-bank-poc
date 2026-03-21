import { PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";

/** Verify an off-chain `signMessage` signature (Phantom / wallet-standard style). */
export function verifySolanaOffchainMessageSignature(params: {
  messageUtf8: string;
  signature: Uint8Array;
  publicKeyBase58: string;
}): boolean {
  try {
    const messageBytes = new TextEncoder().encode(params.messageUtf8);
    const pubkey = new PublicKey(params.publicKeyBase58).toBytes();
    return nacl.sign.detached.verify(messageBytes, params.signature, pubkey);
  } catch {
    return false;
  }
}
