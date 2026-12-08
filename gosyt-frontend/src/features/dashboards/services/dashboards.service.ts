import { apiClient } from '../../../lib/apiClient';
import type { DashboardData } from '../types';

export const dashboardsService = {
  async obtener(): Promise<DashboardData> {
    const response = await apiClient.get<DashboardData>('/dashboards');
    return response.data;
  },
};
