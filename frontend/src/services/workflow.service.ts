import api from "./api";

import type {
  ApiResponse,
  Workflow,
  CreateWorkflowInput,
  UpdateWorkflowInput,
  WorkflowQueryParams,
  WorkflowListResponse,
} from "../types/workflow.types";

export const workflowService = {

  // Create a new workflow

  async create(
    input: CreateWorkflowInput
  ): Promise<Workflow> {

    const response = await api.post<
      ApiResponse<Workflow>
    >("/workflows", input);

    return response.data.data;
  },

  // Retrieve all workflows

  async getAll(
    params: WorkflowQueryParams = {}
  ): Promise<WorkflowListResponse> {

    const response = await api.get<
      ApiResponse<WorkflowListResponse>
    >("/workflows", {
      params,
    });

    return response.data.data;
  },

  // Retrieve a single workflow

  async getById(
    workflowId: string
  ): Promise<Workflow> {

    const response = await api.get<
      ApiResponse<Workflow>
    >(`/workflows/${workflowId}`);

    return response.data.data;
  },

  // Update a draft workflow

  async update(
    workflowId: string,
    input: UpdateWorkflowInput
  ): Promise<Workflow> {

    const response = await api.patch<
      ApiResponse<Workflow>
    >(
      `/workflows/${workflowId}`,
      input
    );

    return response.data.data;
  },

  // Delete a workflow

  async remove(
    workflowId: string
  ): Promise<void> {

    await api.delete(
      `/workflows/${workflowId}`
    );
  },

  // Activate a workflow

  async activate(
    workflowId: string
  ): Promise<Workflow> {

    const response = await api.post<
      ApiResponse<Workflow>
    >(`/workflows/${workflowId}/activate`);

    return response.data.data;
  },

  // Deactivate a workflow

  async deactivate(
    workflowId: string
  ): Promise<Workflow> {

    const response = await api.post<
      ApiResponse<Workflow>
    >(`/workflows/${workflowId}/deactivate`);

    return response.data.data;
  },
};