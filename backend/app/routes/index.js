import { Router } from "express";
import authRoutes from "./auth.routes.js";
import userRoutes from "./user.routes.js";
import vehicleRoutes from "./vehicle.routes.js";
import driverRoutes from "./vehicle-t3.routes.js";
import destinationRoutes from "./destination.routes.js";
import noteRoutes from "./note.routes.js";
import areaRoutes from "./area.routes.js";
import requestRoutes from "./Request.routes.js";
import vehicleLogRoutes from "./vehicleLog.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

router.use("/", authRoutes);
router.use("/users", userRoutes);
// Register before /vehicle-t3/:driver_id, or "destinations" and "notes" are parsed as a driver id.
router.use("/vehicle-t3/destinations", destinationRoutes);
router.use("/vehicle-t3/notes", noteRoutes);
router.use("/vehicle-t3", vehicleRoutes);
router.use("/vehicle-t3", driverRoutes);
router.use("/areas", areaRoutes);
router.use("/", requestRoutes);
router.use("/vehicle-logs", vehicleLogRoutes);

export default router;
