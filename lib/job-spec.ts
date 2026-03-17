/**
 * Machine-readable job spec for agent-to-agent escrow.
 * The smart contract does not judge quality; it checks "did the approved
 * evaluator submit a passing result per the agreed rubric?"
 * See README "Escrow & evaluator design".
 */

export type QualityRubricEntry = {
  name: string;
  /** e.g. "coverage", "hallucination_rate", "schema_validity" */
  min?: number;
  max?: number;
  /** For discrete: required value or "required" */
  required?: boolean | string;
  weight?: number;
};

export type JobSpec = {
  task: string;
  outputSchema?: string; // JSON schema or format id
  rubric: QualityRubricEntry[];
  evaluatorAgentId: string;
  passThreshold: number;
  paymentAmount: number;
  paymentCurrency: string;
  deadlineAt: string; // ISO
  disputeWindowHours: number;
  fallbackDescription?: string;
};

/** Serialize spec for hashing (deterministic). Contract stores job_spec_hash. */
export function jobSpecHash(spec: JobSpec): string {
  const payload = JSON.stringify({
    task: spec.task,
    outputSchema: spec.outputSchema ?? "",
    rubric: spec.rubric,
    evaluatorAgentId: spec.evaluatorAgentId,
    passThreshold: spec.passThreshold,
    paymentAmount: spec.paymentAmount,
    paymentCurrency: spec.paymentCurrency,
    deadlineAt: spec.deadlineAt,
    disputeWindowHours: spec.disputeWindowHours,
  });
  // Simple hash for MVP; in production use SHA-256 or same hash as onchain contract
  let h = 0;
  for (let i = 0; i < payload.length; i++) {
    h = (Math.imul(31, h) + payload.charCodeAt(i)) | 0;
  }
  return "spec_" + Math.abs(h).toString(16);
}

export type EvaluationAttestation = {
  jobId: string;
  score: number;
  passed: boolean;
  resultHash?: string;
  /** Evaluator's signed payload for oracle / chain */
  signature?: string;
};
