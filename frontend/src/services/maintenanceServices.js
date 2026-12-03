import apiClient from "./services.js";

export default {
  getMaintenanceInfo(make, model, year) {
    return apiClient.get("maintenance-infos", { params: { make, model, year } });
  },

  updateMaintenanceInfo(make, model, year, info) {
    return apiClient.put("maintenance-infos", info, { params: { make, model, year } });
  },

  createMaintenanceInfo(info) {
    return apiClient.post("maintenance-info/", info);
  },

  getRequests(vehicleId) {
    return apiClient.get(`vehicles/${vehicleId}/requests`);
  },

  getNotes(requestId) {
    return apiClient.get(`notes/${requestId}`);
  },

  createNote(note) {
    return apiClient.post("notes/", note);
  },

  updateNote(noteId, note) {
    return apiClient.put(`notes/${noteId}`, note);
  },

  deleteNote(noteId) {
    return apiClient.delete(`notes/${noteId}`);
  },

  getFuels() {
    return apiClient.get("fuels/");
  },

  createFuel(fuel) {
    return apiClient.post("fuels/", fuel);
  },

  updateFuel(fuelId, fuel) {
    return apiClient.put(`fuels/${fuelId}`, fuel);
  },

  deleteFuel(fuelId) {
    return apiClient.delete(`fuels/${fuelId}`);
  },

  getVehicle(vin) {
    return apiClient.get(`vehicles/${vin}`);
  },

  updateVehicle(vin, vehicle) {
    return apiClient.put(`vehicles/${vin}`, vehicle);
  },

  updateVehicleMileage(vin, mileage) {
    return apiClient.put(`vehicles/${vin}`, { mileage });
  },

  createVehicleServiceLog(log) {
    return apiClient.post("vehicle-service-logs/", log);
  },
};
