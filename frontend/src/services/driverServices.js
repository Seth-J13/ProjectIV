import apiClient from "./services.js";

const driverServices = {
  findAll() {
    return apiClient.get("/drivers");
  },

  create(driver) {
    return apiClient.post("/drivers", driver);
  },

  update(driverId, driver) {
    return apiClient.put(`/drivers/${driverId}`, driver);
  },

  remove(driverId) {
    return apiClient.delete(`/drivers/${driverId}`);
  },
};

export default driverServices;
