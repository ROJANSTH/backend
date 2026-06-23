import { Router } from "express";
import { AdminUserController } from "../controller/user.controller";
import { authenticate } from "../../../../middleware/auth.middleware";
import { authorizeAdmin } from "../../../../middleware/admin.middleware";

const adminUserRouter = Router();

adminUserRouter.use(authenticate, authorizeAdmin);

adminUserRouter.get("/", AdminUserController.list);
adminUserRouter.get("/:id", AdminUserController.getById);
adminUserRouter.post("/", AdminUserController.create);
adminUserRouter.put("/:id", AdminUserController.update);
adminUserRouter.delete("/:id", AdminUserController.delete);

export default adminUserRouter;
