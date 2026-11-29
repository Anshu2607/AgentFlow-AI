import api from "./api";

import type {
  Generation,
  GenerateWorkflowInput,
  GenerationListParams,
  GenerationListResponse,
  GenerationApiResponse,
} from "../types/generation.types";

export const generationService = {

  // Generate an AI workflow proposal.

  async generate(
    input: GenerateWorkflowInput
  ): Promise<Generation> {

    const response = await api.post<
      GenerationApiResponse<Generation>
    >(
      "/ai/generate",

      input,

      {
        timeout: 180000,
      }
    );

    return response.data.data;
  },

  // Retrieve generation history.

  async getAll(
    params: GenerationListParams = {}
  ): Promise<GenerationListResponse> {

    const response = await api.get<
      GenerationApiResponse<GenerationListResponse>
    >(
      "/ai/generations",

      {
        params,
      }
    );

    return response.data.data;
  },

  // Retrieve individual generation details.

  async getById(
    generationId: string
  ): Promise<Generation> {

    const response = await api.get<
      GenerationApiResponse<Generation>
    >(
      `/ai/generations/${generationId}`
    );

    return response.data.data;
  },

  // Approve generated workflow proposal.

  async approve(
    generationId: string
  ): Promise<Generation> {

    const response = await api.post<
      GenerationApiResponse<Generation>
    >(
      `/ai/generations/${generationId}/approve`
    );

    return response.data.data;
  },

  // Reject generated workflow proposal.

  async reject(
    generationId: string
  ): Promise<Generation> {

    const response = await api.post<
      GenerationApiResponse<Generation>
    >(
      `/ai/generations/${generationId}/reject`
    );

    return response.data.data;
  },
};