import { Router } from "express";
import driver from "../controllers/driver.controller.js";
import { authenticate, requireAdmin } from "../authorization/authorization.js";

const router = Router();

router.get("/", authenticate, driver.findAll);
router.post("/", [authenticate, requireAdmin], driver.create);
// Digits only. A name such as "notes" must fall through to that resource's router.
router.get("/:driver_id(\\d+)", authenticate, driver.findOne);
router.put("/:driver_id(\\d+)", [authenticate, requireAdmin], driver.update);
router.delete("/:driver_id(\\d+)", [authenticate, requireAdmin], driver.remove);

export default router;
