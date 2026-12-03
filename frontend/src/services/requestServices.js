import apiClient from "./services.js";

const requestServices = {
  findAll() {
    return apiClient.get("/requests");
  },

  findVehicles() {
    return apiClient.get("/vehicle-choices");
  },

  findDrivers() {
    return apiClient.get("/driver-choices");
  },

  findDestinations() {
    return apiClient.get("/destination-choices");
  },

  create(body) {
    return apiClient.post("/requests", body);
  },

  update(requestId, body) {
    return apiClient.put(`/requests/${requestId}`, body);
  },

  remove(requestId) {
    return apiClient.delete(`/requests/${requestId}`);
  },
};

export default requestServices;
