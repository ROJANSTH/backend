import { Router } from "express";
import { authenticate } from "../../../middleware/auth.middleware";
import { asyncRoute } from "../../hostel/route/hostel.route";
import { KhaltiController } from "../controller/khalti.controller";

const router = Router();

router.post(
    "/khalti/:bookingId/initiate",
    authenticate,
    asyncRoute(KhaltiController.initiate)
);
router.post(
    "/khalti/:bookingId/verify",
    authenticate,
    asyncRoute(KhaltiController.verify)
);

export default router;
