import apiClient from "./services.js";

export default {
  getVehicles() {
    return apiClient.get("vehicles/");
  },

  getVehicle(vin) {
    return apiClient.get(`vehicles/${vin}`);
  },

  createVehicle(vehicle) {
    return apiClient.put("vehicles/", vehicle);
  },

  updateVehicle(vin, vehicle) {
    return apiClient.post(`vehicles/${vin}`, vehicle);
  },

  deleteVehicle(vin) {
    return apiClient.delete(`vehicles/${vin}`);
  },

  getFuels() {
    return apiClient.get("fuels/");
  },

  createFuel(fuel) {
    return apiClient.post("fuels/", fuel);
  },

  getMaintenanceInfo(make, model, year) {
    return apiClient.get("maintenance-info", { params: { make, model, year } });
  },

  createMaintenanceInfo(info) {
    const { make, model, year } = info;
    return apiClient.put("maintenance-info", info, { params: { make, model, year } });
  },
};
