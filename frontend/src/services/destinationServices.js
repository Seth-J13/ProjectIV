import apiClient from "./services.js";

export function listDestinations(offset = 0) {
  return apiClient.get("destinations", { params: { offset } });
}

export function createDestination(body) {
  return apiClient.post("destinations/", body);
}

export function updateDestination(id, body) {
  return apiClient.put(`destinations/${id}`, body);
}

export function deleteDestination(id) {
  return apiClient.delete(`destinations/${id}`);
}
