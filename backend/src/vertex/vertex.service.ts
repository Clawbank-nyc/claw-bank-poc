import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VertexAI } from '@google-cloud/vertexai';

export type VertexGenerateParams = {
  userMessage: string;
  systemInstruction?: string;
  modelId: string;
  /** Passed to Vertex `generationConfig` (from agent `config.model`). */
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
    topP?: number;
    topK?: number;
  };
};

@Injectable()
export class VertexService {
  private readonly logger = new Logger(VertexService.name);

  constructor(private readonly config: ConfigService) {}

  /** Resolved GCP project id for Vertex, or null if unset. */
  getProjectId(): string | null {
    const p =
      this.config.get<string>('GOOGLE_CLOUD_PROJECT')?.trim() ||
      this.config.get<string>('GCP_PROJECT')?.trim() ||
      this.config.get<string>('GCLOUD_PROJECT')?.trim();
    return p || null;
  }

  async generate(params: VertexGenerateParams): Promise<{ text: string; raw: unknown }> {
    const project = this.getProjectId();
    const location =
      this.config.get<string>('VERTEX_LOCATION') ??
      this.config.get<string>('VERTEX_AI_LOCATION') ??
      'us-central1';

    if (!project) {
      throw new BadRequestException(
        'Vertex AI requires GOOGLE_CLOUD_PROJECT (or GCP_PROJECT) in the environment — set it to your Google Cloud project ID (see .env.example).',
      );
    }

    const vertex = new VertexAI({ project, location });
    const model = vertex.getGenerativeModel({
      model: params.modelId,
      systemInstruction: params.systemInstruction
        ? { role: 'system', parts: [{ text: params.systemInstruction }] }
        : undefined,
    });

    const gen = params.generationConfig;
    const generationConfig =
      gen &&
      (gen.maxOutputTokens != null ||
        gen.temperature != null ||
        gen.topP != null ||
        gen.topK != null)
        ? {
            ...(gen.maxOutputTokens != null ? { maxOutputTokens: gen.maxOutputTokens } : {}),
            ...(gen.temperature != null ? { temperature: gen.temperature } : {}),
            ...(gen.topP != null ? { topP: gen.topP } : {}),
            ...(gen.topK != null ? { topK: gen.topK } : {}),
          }
        : undefined;

    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [{ text: params.userMessage }],
        },
      ],
      ...(generationConfig && Object.keys(generationConfig).length > 0
        ? { generationConfig }
        : {}),
    });

    const response = result.response;
    const cand = response.candidates?.[0];
    const parts = cand?.content?.parts ?? [];
    const text = parts
      .map((p) => (typeof (p as { text?: string }).text === 'string' ? (p as { text: string }).text : ''))
      .filter(Boolean)
      .join('');

    const raw = {
      usageMetadata: response.usageMetadata,
      candidates: response.candidates,
    };

    this.logger.log(`Vertex generate ok model=${params.modelId} chars=${text.length}`);
    return { text, raw };
  }
}
