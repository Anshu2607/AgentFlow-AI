import api from "./api";

import type {
  Schedule,
  CreateScheduleInput,
  UpdateScheduleInput,
  ScheduleQueryParams,
  ScheduleListResponse,
  SchedulePreviewInput,
  SchedulePreviewResult,
  ScheduleApiResponse,
} from "../types/schedule.types";

export const scheduleService = {

  // Register a new schedule.

  async create(
    input: CreateScheduleInput
  ): Promise<Schedule> {

    const response = await api.post<
      ScheduleApiResponse<Schedule>
    >("/schedules", input);

    return response.data.data;
  },

  // Retrieve schedules.

  async getAll(
    params: ScheduleQueryParams = {}
  ): Promise<ScheduleListResponse> {

    const response = await api.get<
      ScheduleApiResponse<ScheduleListResponse>
    >("/schedules", {

      params,
    });

    return response.data.data;
  },

  // Retrieve a schedule by ID.

  async getById(
    scheduleId: string
  ): Promise<Schedule> {

    const response = await api.get<
      ScheduleApiResponse<Schedule>
    >(`/schedules/${encodeURIComponent(scheduleId)}`);

    return response.data.data;
  },

  // Retrieve the schedule associated with a workflow.

  async getByWorkflowId(
    workflowId: string
  ): Promise<Schedule | null> {

    const result = await scheduleService.getAll({

      workflowId,

      page: 1,

      limit: 1,
    });

    return result.schedules[0] ?? null;
  },

  // Update schedule configuration metadata.

  async update(
    scheduleId: string,
    input: UpdateScheduleInput
  ): Promise<Schedule> {

    const response = await api.patch<
      ScheduleApiResponse<Schedule>
    >(
      `/schedules/${encodeURIComponent(scheduleId)}`,
      input
    );

    return response.data.data;
  },

  // Enable automatic execution.

  async activate(
    scheduleId: string
  ): Promise<Schedule> {

    return scheduleService.update(scheduleId, {

      isActive: true,
    });
  },

  // Disable automatic execution.

  async deactivate(
    scheduleId: string
  ): Promise<Schedule> {

    return scheduleService.update(scheduleId, {

      isActive: false,
    });
  },

  // Delete a disabled schedule.

  async remove(
    scheduleId: string
  ): Promise<void> {

    await api.delete(
      `/schedules/${encodeURIComponent(scheduleId)}`
    );
  },

  // Preview upcoming execution timestamps.

  async preview(
    input: SchedulePreviewInput
  ): Promise<SchedulePreviewResult> {

    const response = await api.post<
      ScheduleApiResponse<SchedulePreviewResult>
    >("/schedules/preview", input);

    return response.data.data;
  },
};