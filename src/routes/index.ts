import { Router } from "express";
import userRouter from "../modules/user/route/user.route";
import adminUserRouter from "../modules/admin/user/route/user.route";
import hostelRouter from "../modules/hostel/route/hostel.route";
import adminHostelRouter from "../modules/hostel/route/admin-hostel.route";
import notificationRouter from "../modules/notification/notification.route";
import ownerHostelRouter from "../modules/hostel/route/owner-hostel.route";
import paymentRouter from "../modules/payment/route/payment.route";

const router = Router();

router.use("/auth", userRouter);
router.use("/admin/users", adminUserRouter);
router.use("/hostels", hostelRouter);
router.use("/admin/hostels", adminHostelRouter);
router.use("/notifications", notificationRouter);
router.use("/owner/hostels", ownerHostelRouter);
router.use("/payments", paymentRouter);

export default router;
