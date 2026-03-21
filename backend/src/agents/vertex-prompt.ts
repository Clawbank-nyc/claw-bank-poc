/**
 * Builds the single Vertex `systemInstruction` string from the same config fields
 * the interactive agent editor collects (goal + prompts), so what users configure
 * is what we send to Google (plus the live user message as the user turn).
 */
export function buildVertexSystemInstruction(
  cfg: Record<string, unknown>,
  agentRow: { systemPrompt: string },
): string {
  const goal = cfg.goal as
    | {
        role?: string;
        objective?: string;
        successCriteria?: string[];
        stopConditions?: string[];
        outputFormat?: string;
      }
    | undefined;
  const prompts = cfg.prompts as
    | {
        preUserPrompt?: string | null;
        systemPrompt?: string;
        postUserPrompt?: string | null;
        outputTemplate?: string;
      }
    | undefined;

  const parts: string[] = [];

  if (goal?.role?.trim()) {
    parts.push(`Role: ${goal.role.trim()}`);
  }
  if (goal?.objective?.trim()) {
    parts.push(`Primary objective: ${goal.objective.trim()}`);
  }
  if (goal?.successCriteria?.length) {
    parts.push(`Success criteria:\n- ${goal.successCriteria.filter(Boolean).join('\n- ')}`);
  }
  if (goal?.stopConditions?.length) {
    parts.push(`Stop conditions:\n- ${goal.stopConditions.filter(Boolean).join('\n- ')}`);
  }

  if (prompts?.preUserPrompt?.trim()) {
    parts.push(prompts.preUserPrompt.trim());
  }

  const core = (prompts?.systemPrompt ?? agentRow.systemPrompt).trim();
  if (core) {
    parts.push(core);
  }

  if (prompts?.postUserPrompt?.trim()) {
    parts.push(prompts.postUserPrompt.trim());
  }
  if (prompts?.outputTemplate?.trim()) {
    parts.push(`Output template / schema:\n${prompts.outputTemplate.trim()}`);
  }
  if (goal?.outputFormat?.trim()) {
    parts.push(`Preferred output format: ${goal.outputFormat.trim()}`);
  }

  const joined = parts.filter(Boolean).join('\n\n');
  return joined || agentRow.systemPrompt.trim() || 'You are a helpful assistant.';
}
