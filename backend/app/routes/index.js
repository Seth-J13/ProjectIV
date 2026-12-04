import { Router } from "express";
import authRoutes from "./auth.routes.js";
import userRoutes from "./user.routes.js";
import vehicleRoutes from "./vehicle.routes.js";
import driverRoutes from "./vehicle-t3.routes.js";
import destinationRoutes from "./destination.routes.js";
import noteRoutes from "./note.routes.js";
import imageRoutes from "./image.routes.js";
import areaRoutes from "./area.routes.js";
import requestRoutes from "./Request.routes.js";
import vehicleLogRoutes from "./vehicleLog.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

router.use("/", authRoutes);
router.use("/users", userRoutes);
router.use("/destinations", destinationRoutes);
router.use("/notes", noteRoutes);
router.use("/note-images", imageRoutes("note"));
router.use("/vehicle-images", imageRoutes("vehicle"));
router.use("/area-images", imageRoutes("area"));
router.use("/drivers", driverRoutes);
router.use("/areas", areaRoutes);
router.use("/vehicle-logs", vehicleLogRoutes);
router.use("/", vehicleRoutes);
router.use("/", requestRoutes);

export default router;
