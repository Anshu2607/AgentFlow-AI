import api from "./api";

import type {
  ApiResponse,
} from "../types/workflow.types";

import type {
  DashboardStatistics,
} from "../types/dashboard.types";

export const dashboardService = {

  async getStatistics(): Promise<DashboardStatistics> {

    const response = await api.get<
      ApiResponse<DashboardStatistics>
    >("/dashboard/stats");

    return response.data.data;
  },
};