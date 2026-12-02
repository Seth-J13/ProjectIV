import { Router } from "express";
import requests from "../controllers/request.controller.js";
import { authenticate } from "../authorization/authorization.js";

const router = Router();

router.get("/vehicle-choices", authenticate, requests.findVehicles);
router.get("/driver-choices", authenticate, requests.findDrivers);
router.get("/destination-choices", authenticate, requests.findDestinations);
router.get("/requests", authenticate, requests.findAll);
router.get("/requests/:requestId", authenticate, requests.findOne);
router.post("/requests", authenticate, requests.create);
router.put("/requests/:requestId", authenticate, requests.update);
router.delete("/requests/:requestId", authenticate, requests.remove);

export default router;
