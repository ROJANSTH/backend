import { Router } from "express";
import userRouter from "../modules/user/route/user.route";
import adminUserRouter from "../modules/admin/user/route/user.route";

const router = Router();

router.use("/auth", userRouter);
router.use("/admin/users", adminUserRouter);

export default router;
