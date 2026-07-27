import { Router, Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { Hostel } from "../schema/hostel.schema";
import { Booking, Review, SavedHostel } from "../schema/engagement.schema";
import { authenticate } from "../../../middleware/auth.middleware";
import { authorizeAdmin } from "../../../middleware/admin.middleware";
import { ApiResponseHelper } from "../../../utils/apihelper.util";
import { Notification } from "../../notification/notification.schema";

const router = Router();
const asyncRoute = (handler: (req: Request, res: Response) => Promise<Response>) =>
    (req: Request, res: Response, next: NextFunction) => { void handler(req, res).catch(next); };
const objectId = (id: string) => Types.ObjectId.isValid(id);

const hostelFields = z.object({
    name: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(200),
    description: z.string().trim().min(20).max(2000),
    pricePerNight: z.coerce.number().nonnegative(),
    totalBeds: z.coerce.number().int().positive(),
    availableBeds: z.coerce.number().int().nonnegative(),
    roomTypes: z.array(z.enum(["mixed-dorm", "female-dorm", "male-dorm", "private"])).default(["mixed-dorm"]),
    genderPolicy: z.enum(["mixed", "female-only", "male-only"]).default("mixed"),
    amenities: z.array(z.string().trim().min(1)).default([]),
    images: z.array(z.string().trim().min(1)).default([]),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
});
const hostelInput = hostelFields.refine((v) => v.availableBeds <= v.totalBeds, "Available beds cannot exceed total beds");
const hostelUpdateInput = hostelFields.partial().refine(
    (v) => v.availableBeds === undefined || v.totalBeds === undefined || v.availableBeds <= v.totalBeds,
    "Available beds cannot exceed total beds"
);

const updateRating = async (hostelId: string) => {
    const stats = await Review.aggregate([
        { $match: { hostel: new Types.ObjectId(hostelId) } },
        { $group: { _id: null, rating: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    await Hostel.findByIdAndUpdate(hostelId, {
        rating: stats[0]?.rating ?? 0,
        reviewCount: stats[0]?.count ?? 0,
    });
};

router.get("/", asyncRoute(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const query: Record<string, unknown> = { active: true, moderationStatus: { $in: ["approved", null] } };
    if (req.query.city) query.city = { $regex: String(req.query.city), $options: "i" };
    if (req.query.search) query.$text = { $search: String(req.query.search) };
    if (req.query.maxPrice) query.pricePerNight = { $lte: Number(req.query.maxPrice) };
    if (req.query.minPrice) query.pricePerNight = { ...(query.pricePerNight as object ?? {}), $gte: Number(req.query.minPrice) };
    if (req.query.minRating) query.rating = { $gte: Number(req.query.minRating) };
    if (req.query.roomType) query.roomTypes = String(req.query.roomType);
    if (req.query.genderPolicy) query.genderPolicy = String(req.query.genderPolicy);
    if (req.query.amenities) query.amenities = { $all: String(req.query.amenities).split(",").filter(Boolean) };
    if (req.query.featured === "true") query.featured = true;
    const sort: Record<string, 1 | -1> = req.query.sort === "price" ? { pricePerNight: 1 } : { featured: -1, rating: -1, createdAt: -1 };
    let all = await Hostel.find(query).sort(sort).lean();
    const checkIn = req.query.checkIn ? new Date(String(req.query.checkIn)) : null;
    const checkOut = req.query.checkOut ? new Date(String(req.query.checkOut)) : null;
    const guests = Math.max(1, Number(req.query.guests) || 1);
    if (checkIn && checkOut && checkOut > checkIn) {
        const occupied = await Booking.aggregate([{ $match: { hostel: { $in: all.map(h => h._id) }, status: { $in: ["pending", "confirmed"] }, checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } } }, { $group: { _id: "$hostel", guests: { $sum: "$guests" } } }]);
        const byHostel = new Map(occupied.map(row => [String(row._id), row.guests]));
        all = all.filter(hostel => hostel.availableBeds - (byHostel.get(String(hostel._id)) ?? 0) >= guests);
    }
    const total = all.length;
    const data = all.slice((page - 1) * limit, page * limit);
    return ApiResponseHelper.success(res, data, "Hostels retrieved", 200, { page, limit, total, totalPages: Math.ceil(total / limit) });
}));

router.get("/saved", authenticate, asyncRoute(async (req, res) => {
    const rows = await SavedHostel.find({ user: req.userId }).populate("hostel").sort({ createdAt: -1 });
    return ApiResponseHelper.success(res, rows.map((row) => row.hostel), "Saved hostels retrieved");
}));

router.get("/bookings", authenticate, asyncRoute(async (req, res) => {
    const data = await Booking.find({ user: req.userId }).populate("hostel").sort({ createdAt: -1 });
    return ApiResponseHelper.success(res, data, "Bookings retrieved");
}));

router.get("/bookings/:id", authenticate, asyncRoute(async (req, res) => {
    const booking = objectId(String(req.params.id))
        ? await Booking.findOne({ _id: String(req.params.id), user: req.userId }).populate("hostel")
        : null;
    return booking
        ? ApiResponseHelper.success(res, booking, "Booking retrieved")
        : ApiResponseHelper.error(res, "Booking not found", 404);
}));

router.get("/dashboard", authenticate, asyncRoute(async (req, res) => {
    const [saved, bookings, reviews, upcoming] = await Promise.all([
        SavedHostel.countDocuments({ user: req.userId }), Booking.countDocuments({ user: req.userId }),
        Review.countDocuments({ user: req.userId }),
        Booking.find({ user: req.userId, status: { $in: ["pending", "confirmed"] }, checkOut: { $gte: new Date() } }).populate("hostel").sort({ checkIn: 1 }).limit(3),
    ]);
    return ApiResponseHelper.success(res, { saved, bookings, reviews, upcoming }, "Dashboard retrieved");
}));

router.get("/:id/reviews", asyncRoute(async (req, res) => {
    if (!objectId(String(req.params.id))) return ApiResponseHelper.error(res, "Invalid hostel", 400);
    const data = await Review.find({ hostel: String(req.params.id) }).populate("user", "name profileImage").sort({ createdAt: -1 });
    return ApiResponseHelper.success(res, data, "Reviews retrieved");
}));

router.get("/:id", asyncRoute(async (req, res) => {
    if (!objectId(String(req.params.id))) return ApiResponseHelper.error(res, "Invalid hostel", 400);
    const hostel = await Hostel.findOne({ _id: String(req.params.id), active: true, moderationStatus: { $in: ["approved", null] } });
    return hostel ? ApiResponseHelper.success(res, hostel, "Hostel retrieved") : ApiResponseHelper.error(res, "Hostel not found", 404);
}));

router.post("/:id/save", authenticate, asyncRoute(async (req, res) => {
    if (!objectId(String(req.params.id)) || !await Hostel.exists({ _id: String(req.params.id), active: true, moderationStatus: { $in: ["approved", null] } })) return ApiResponseHelper.error(res, "Hostel not found", 404);
    const existing = await SavedHostel.findOne({ user: req.userId, hostel: String(req.params.id) });
    if (existing) { await existing.deleteOne(); return ApiResponseHelper.success(res, { saved: false }, "Removed from saved hostels"); }
    await SavedHostel.create({ user: req.userId, hostel: String(req.params.id) });
    return ApiResponseHelper.success(res, { saved: true }, "Hostel saved", 201);
}));

router.post("/:id/bookings", authenticate, asyncRoute(async (req, res) => {
    const parsed = z.object({ checkIn: z.coerce.date(), checkOut: z.coerce.date(), guests: z.coerce.number().int().positive(), paymentMethod: z.enum(["cash", "esewa", "khalti"]).default("cash") }).safeParse(req.body);
    if (!parsed.success || parsed.data.checkOut <= parsed.data.checkIn || parsed.data.checkIn < new Date(new Date().setHours(0,0,0,0))) return ApiResponseHelper.error(res, "Enter valid future check-in and check-out dates", 400);
    const hostel = objectId(String(req.params.id)) ? await Hostel.findOne({ _id: String(req.params.id), active: true, moderationStatus: { $in: ["approved", null] } }) : null;
    if (!hostel) return ApiResponseHelper.error(res, "Hostel not found", 404);
    const overlaps = await Booking.aggregate([
        { $match: { hostel: hostel._id, status: { $in: ["pending", "confirmed"] }, checkIn: { $lt: parsed.data.checkOut }, checkOut: { $gt: parsed.data.checkIn } } },
        { $group: { _id: null, guests: { $sum: "$guests" } } },
    ]);
    const remainingBeds = hostel.availableBeds - (overlaps[0]?.guests ?? 0);
    if (parsed.data.guests > remainingBeds) return ApiResponseHelper.error(res, `Only ${Math.max(0, remainingBeds)} beds are available for those dates`, 409);
    const nights = Math.ceil((parsed.data.checkOut.getTime() - parsed.data.checkIn.getTime()) / 86400000);
    const booking = await Booking.create({ user: req.userId, hostel: hostel._id, ...parsed.data, paymentStatus: parsed.data.paymentMethod === "cash" ? "unpaid" : "pending", totalPrice: nights * hostel.pricePerNight });
    await Notification.create({ user: req.userId, type: "booking", title: "Booking confirmed", message: `Your booking at ${hostel.name} has been created.`, href: "/bookings" });
    if (hostel.owner) await Notification.create({ user: hostel.owner, type: "booking", title: "New booking", message: `${parsed.data.guests} guest(s) booked ${hostel.name}.`, href: "/owner/bookings" });
    return ApiResponseHelper.success(res, await booking.populate("hostel"), "Booking created", 201);
}));

router.patch("/bookings/:id/cancel", authenticate, asyncRoute(async (req, res) => {
    const booking = objectId(String(req.params.id)) ? await Booking.findOne({ _id: String(req.params.id), user: req.userId }) : null;
    if (!booking) return ApiResponseHelper.error(res, "Booking not found", 404);
    if (!["pending", "confirmed"].includes(booking.status)) return ApiResponseHelper.error(res, "Booking cannot be cancelled", 409);
    booking.status = "cancelled"; await booking.save();
    await Notification.create({ user: req.userId, type: "booking", title: "Booking cancelled", message: "Your booking was cancelled successfully.", href: "/bookings" });
    return ApiResponseHelper.success(res, booking, "Booking cancelled");
}));

router.post("/:id/reviews", authenticate, asyncRoute(async (req, res) => {
    const parsed = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().min(5).max(1000) }).safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, "Rating and a meaningful comment are required", 400);
    if (!objectId(String(req.params.id)) || !await Hostel.exists({ _id: String(req.params.id) })) return ApiResponseHelper.error(res, "Hostel not found", 404);
    if (!await Booking.exists({ user: req.userId, hostel: String(req.params.id), status: { $ne: "cancelled" } })) return ApiResponseHelper.error(res, "Only guests with a booking can review this hostel", 403);
    const review = await Review.findOneAndUpdate({ user: req.userId, hostel: String(req.params.id) }, parsed.data, { upsert: true, new: true, setDefaultsOnInsert: true });
    await updateRating(String(req.params.id));
    return ApiResponseHelper.success(res, review, "Review saved", 201);
}));

export default router;
export { hostelInput, hostelUpdateInput, asyncRoute };
