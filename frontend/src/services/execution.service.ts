import api from "./api";

import type {
  ApiResponse,
} from "../types/workflow.types";

import type {
  Execution,
  ExecutionListResponse,
  ExecutionQueryParams,
  ExecuteWorkflowInput,
} from "../types/execution.types";

export const executionService = {

  // Execute an active workflow

  async execute(
    workflowId: string,
    input: ExecuteWorkflowInput
  ): Promise<Execution> {

    const response = await api.post<
      ApiResponse<Execution>
    >(
      `/workflows/${workflowId}/execute`,
      input,
      {
        timeout: 90000,
      }
    );

    return response.data.data;
  },

  // Retrieve all execution history

  async getAll(
    params: ExecutionQueryParams = {}
  ): Promise<ExecutionListResponse> {

    const response = await api.get<
      ApiResponse<ExecutionListResponse>
    >("/executions", {
      params,
    });

    return response.data.data;
  },

  // Retrieve detailed execution results

  async getById(
    executionId: string
  ): Promise<Execution> {

    const response = await api.get<
      ApiResponse<Execution>
    >(`/executions/${executionId}`);

    return response.data.data;
  },

  // Retrieve executions for a workflow

  async getByWorkflow(
    workflowId: string,
    params: Omit<
      ExecutionQueryParams,
      "workflowId"
    > = {}
  ): Promise<ExecutionListResponse> {

    const response = await api.get<
      ApiResponse<ExecutionListResponse>
    >(
      `/workflows/${workflowId}/executions`,
      {
        params,
      }
    );

    return response.data.data;
  },
};