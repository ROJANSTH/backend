import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../../middleware/auth.middleware";
import { authorizeOwner } from "../../../middleware/owner.middleware";
import { ApiResponseHelper } from "../../../utils/apihelper.util";
import { Notification } from "../../notification/notification.schema";
import { Types } from "mongoose";
import { Booking } from "../schema/engagement.schema";
import { Hostel } from "../schema/hostel.schema";
import { asyncRoute, hostelInput, hostelUpdateInput } from "./hostel.route";

const router = Router();
router.use(authenticate, authorizeOwner);

router.get("/stats", asyncRoute(async (req, res) => {
    const hostelIds = await Hostel.find({ owner: req.userId }).distinct("_id");
    const [bookings, revenue, active] = await Promise.all([
        Booking.countDocuments({ hostel: { $in: hostelIds } }),
        Booking.aggregate([{ $match: { hostel: { $in: hostelIds }, status: { $in: ["confirmed", "completed"] }, paymentStatus: "paid" } }, { $group: { _id: null, total: { $sum: "$totalPrice" } } }]),
        Booking.countDocuments({ hostel: { $in: hostelIds }, status: { $in: ["pending", "confirmed"] } }),
    ]);
    return ApiResponseHelper.success(res, { hostels: hostelIds.length, bookings, activeBookings: active, revenue: revenue[0]?.total ?? 0 }, "Owner statistics retrieved");
}));

router.get("/bookings", asyncRoute(async (req, res) => {
    const hostelIds = await Hostel.find({ owner: req.userId }).distinct("_id");
    const rows = await Booking.find({ hostel: { $in: hostelIds } }).populate("user", "name email").populate("hostel", "name city").sort({ createdAt: -1 });
    return ApiResponseHelper.success(res, rows, "Property bookings retrieved");
}));

router.patch("/bookings/:id", asyncRoute(async (req, res) => {
    const parsed = z.object({ status: z.enum(["pending", "confirmed", "cancelled", "completed"]).optional(), paymentStatus: z.enum(["unpaid", "pending", "paid", "refunded"]).optional() }).refine(value => value.status || value.paymentStatus).safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, "Invalid booking or payment status", 400);
    if (!Types.ObjectId.isValid(String(req.params.id))) return ApiResponseHelper.error(res, "Booking not found", 404);
    const hostelIds = await Hostel.find({ owner: req.userId }).distinct("_id");
    const booking = await Booking.findOneAndUpdate({ _id: req.params.id, hostel: { $in: hostelIds } }, parsed.data, { new: true }).populate("hostel", "name");
    if (!booking) return ApiResponseHelper.error(res, "Booking not found", 404);
    await Notification.create({ user: booking.user, type: parsed.data.paymentStatus ? "payment" : "booking", title: parsed.data.paymentStatus ? "Payment status updated" : "Booking status updated", message: parsed.data.paymentStatus ? `Your payment at ${(booking.hostel as unknown as { name: string }).name} is now ${booking.paymentStatus}.` : `Your booking at ${(booking.hostel as unknown as { name: string }).name} is now ${booking.status}.`, href: "/bookings" });
    return ApiResponseHelper.success(res, booking, "Booking updated");
}));

router.get("/", asyncRoute(async (req, res) => ApiResponseHelper.success(res, await Hostel.find({ owner: req.userId }).sort({ createdAt: -1 }), "Properties retrieved")));
router.post("/", asyncRoute(async (req, res) => {
    const parsed = hostelInput.safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, parsed.error.issues.map(i => i.message).join(", "), 400);
    return ApiResponseHelper.success(res, await Hostel.create({ ...parsed.data, owner: req.userId, moderationStatus: "pending" }), "Property submitted for approval", 201);
}));
router.put("/:id", asyncRoute(async (req, res) => {
    if (!Types.ObjectId.isValid(String(req.params.id))) return ApiResponseHelper.error(res, "Property not found", 404);
    const parsed = hostelUpdateInput.safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, parsed.error.issues.map(i => i.message).join(", "), 400);
    const current = await Hostel.findOne({ _id: req.params.id, owner: req.userId }).select("totalBeds availableBeds");
    if (!current) return ApiResponseHelper.error(res, "Property not found", 404);
    const nextTotalBeds = parsed.data.totalBeds ?? current.totalBeds;
    const nextAvailableBeds = parsed.data.availableBeds ?? current.availableBeds;
    if (nextAvailableBeds > nextTotalBeds) return ApiResponseHelper.error(res, "Available beds cannot exceed total beds", 400);
    const hostel = await Hostel.findOneAndUpdate({ _id: req.params.id, owner: req.userId }, { ...parsed.data, moderationStatus: "pending", rejectionReason: null }, { new: true, runValidators: true });
    return hostel ? ApiResponseHelper.success(res, hostel, "Property updated") : ApiResponseHelper.error(res, "Property not found", 404);
}));
router.delete("/:id", asyncRoute(async (req, res) => {
    if (!Types.ObjectId.isValid(String(req.params.id))) return ApiResponseHelper.error(res, "Property not found", 404);
    const hostel = await Hostel.findOneAndUpdate({ _id: req.params.id, owner: req.userId }, { active: false }, { new: true });
    return hostel ? ApiResponseHelper.success(res, hostel, "Property deactivated") : ApiResponseHelper.error(res, "Property not found", 404);
}));

export default router;
