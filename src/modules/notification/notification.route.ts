import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { ApiResponseHelper } from "../../utils/apihelper.util";
import { asyncRoute } from "../hostel/route/hostel.route";
import { Notification } from "./notification.schema";
import { Booking } from "../hostel/schema/engagement.schema";

const router = Router();
router.use(authenticate);
router.get("/", asyncRoute(async (req, res) => {
    const reminderLimit = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const upcoming = await Booking.find({ user: req.userId, status: "confirmed", checkIn: { $gte: new Date(), $lte: reminderLimit } }).populate("hostel", "name");
    for (const booking of upcoming) {
        const href = `/bookings#${booking._id}`;
        if (!await Notification.exists({ user: req.userId, type: "booking", title: "Check-in reminder", href })) {
            await Notification.create({ user: req.userId, type: "booking", title: "Check-in reminder", message: `Your stay at ${(booking.hostel as unknown as { name: string }).name} starts on ${booking.checkIn.toLocaleDateString()}.`, href });
        }
    }
    const [data, unread] = await Promise.all([
        Notification.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50),
        Notification.countDocuments({ user: req.userId, read: false }),
    ]);
    return ApiResponseHelper.success(res, { notifications: data, unread }, "Notifications retrieved");
}));
router.patch("/read-all", asyncRoute(async (req, res) => {
    await Notification.updateMany({ user: req.userId, read: false }, { read: true });
    return ApiResponseHelper.success(res, null, "Notifications marked as read");
}));
router.patch("/:id/read", asyncRoute(async (req, res) => {
    const item = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { read: true }, { new: true });
    return item ? ApiResponseHelper.success(res, item, "Notification read") : ApiResponseHelper.error(res, "Notification not found", 404);
}));
export default router;
