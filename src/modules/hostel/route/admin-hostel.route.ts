import { Router } from "express";
import { Hostel } from "../schema/hostel.schema";
import { Booking, Review, SavedHostel } from "../schema/engagement.schema";
import { User } from "../../user/schema/user.schema";
import { authenticate } from "../../../middleware/auth.middleware";
import { authorizeAdmin } from "../../../middleware/admin.middleware";
import { ApiResponseHelper } from "../../../utils/apihelper.util";
import { asyncRoute, hostelInput, hostelUpdateInput } from "./hostel.route";
import { z } from "zod";
import { Announcement, Notification } from "../../notification/notification.schema";
import { AuditLog, logAdminAction } from "../../admin/audit/audit.schema";
import { Types } from "mongoose";

const router = Router();
router.use(authenticate, authorizeAdmin);

router.get("/stats", asyncRoute(async (_req, res) => {
    const [
        users, activeUsers, suspendedUsers, owners, hostels, pendingHostels,
        bookings, activeBookings, unpaidBookings, revenue, reviews,
    ] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ status: { $ne: "suspended" } }),
        User.countDocuments({ status: "suspended" }),
        User.countDocuments({ role: "owner", status: { $ne: "suspended" } }),
        Hostel.countDocuments(),
        Hostel.countDocuments({ moderationStatus: "pending" }),
        Booking.countDocuments(),
        Booking.countDocuments({ status: { $in: ["pending", "confirmed"] } }),
        Booking.countDocuments({ paymentStatus: { $in: ["unpaid", "pending"] }, status: { $ne: "cancelled" } }),
        Booking.aggregate([
            { $match: { status: { $in: ["confirmed", "completed"] }, paymentStatus: "paid" } },
            { $group: { _id: null, total: { $sum: "$totalPrice" } } },
        ]),
        Review.countDocuments(),
    ]);
    return ApiResponseHelper.success(res, {
        users, activeUsers, suspendedUsers, owners, hostels, pendingHostels,
        bookings, activeBookings, unpaidBookings, reviews, revenue: revenue[0]?.total ?? 0,
    }, "Statistics retrieved");
}));

router.get("/bookings", asyncRoute(async (req, res) => {
    const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||20));
    const query:Record<string,unknown>={};if(req.query.status)query.status=String(req.query.status);if(req.query.paymentStatus)query.paymentStatus=String(req.query.paymentStatus);if(req.query.paymentMethod)query.paymentMethod=String(req.query.paymentMethod);
    if(req.query.search){const search=String(req.query.search);const[users,hostels]=await Promise.all([User.find({$or:[{name:{$regex:search,$options:"i"}},{email:{$regex:search,$options:"i"}}]}).distinct("_id"),Hostel.find({$or:[{name:{$regex:search,$options:"i"}},{city:{$regex:search,$options:"i"}}]}).distinct("_id")]);query.$or=[{user:{$in:users}},{hostel:{$in:hostels}}];}
    const[data,total]=await Promise.all([Booking.find(query).populate("user","name email status").populate("hostel","name city").sort({createdAt:-1}).skip((page-1)*limit).limit(limit),Booking.countDocuments(query)]);
    return ApiResponseHelper.success(res, data, "Bookings retrieved",200,{page,limit,total,totalPages:Math.ceil(total/limit)});
}));

router.get("/reviews", asyncRoute(async (req,res)=>{const page=Math.max(1,Number(req.query.page)||1),limit=20;const query:Record<string,unknown>={};if(req.query.rating)query.rating=Number(req.query.rating);const[data,total]=await Promise.all([Review.find(query).populate("user","name email").populate("hostel","name city").sort({createdAt:-1}).skip((page-1)*limit).limit(limit),Review.countDocuments(query)]);return ApiResponseHelper.success(res,data,"Reviews retrieved",200,{page,limit,total,totalPages:Math.ceil(total/limit)});}));
router.delete("/reviews/:id",asyncRoute(async(req,res)=>{if(!Types.ObjectId.isValid(String(req.params.id)))return ApiResponseHelper.error(res,"Review not found",404);const review=await Review.findByIdAndDelete(req.params.id);if(!review)return ApiResponseHelper.error(res,"Review not found",404);const stats=await Review.aggregate([{$match:{hostel:review.hostel}},{$group:{_id:null,rating:{$avg:"$rating"},count:{$sum:1}}}]);await Hostel.findByIdAndUpdate(review.hostel,{rating:stats[0]?.rating??0,reviewCount:stats[0]?.count??0});await logAdminAction(req.userId,"review.delete","review",review._id,{hostel:String(review.hostel)});return ApiResponseHelper.success(res,null,"Review removed");}));

router.get("/activity",asyncRoute(async(req,res)=>{const page=Math.max(1,Number(req.query.page)||1),limit=30;const[data,total]=await Promise.all([AuditLog.find().populate("admin","name email").sort({createdAt:-1}).skip((page-1)*limit).limit(limit),AuditLog.countDocuments()]);return ApiResponseHelper.success(res,data,"Activity retrieved",200,{page,limit,total,totalPages:Math.ceil(total/limit)});}));

router.get("/reports", asyncRoute(async (_req, res) => {
    const since = new Date(); since.setMonth(since.getMonth() - 11); since.setDate(1); since.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const [monthlyRevenue, popularHostels, bookingStatuses, capacity, occupied] = await Promise.all([
        Booking.aggregate([{ $match: { createdAt: { $gte: since }, status: { $in: ["confirmed", "completed"] }, paymentStatus: "paid" } }, { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, revenue: { $sum: "$totalPrice" }, bookings: { $sum: 1 } } }, { $sort: { "_id.year": 1, "_id.month": 1 } }]),
        Booking.aggregate([{ $match: { status: { $ne: "cancelled" } } }, { $group: { _id: "$hostel", bookings: { $sum: 1 }, guests: { $sum: "$guests" }, revenue: { $sum: "$totalPrice" } } }, { $sort: { bookings: -1 } }, { $limit: 5 }, { $lookup: { from: "hostels", localField: "_id", foreignField: "_id", as: "hostel" } }, { $unwind: "$hostel" }, { $project: { name: "$hostel.name", city: "$hostel.city", bookings: 1, guests: 1, revenue: 1 } }]),
        Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        Hostel.aggregate([{ $match: { active: true, moderationStatus: { $in: ["approved", null] } } }, { $group: { _id: null, beds: { $sum: "$totalBeds" } } }]),
        Booking.aggregate([{ $match: { status: "confirmed", checkIn: { $lte: today }, checkOut: { $gt: today } } }, { $group: { _id: null, guests: { $sum: "$guests" } } }]),
    ]);
    const occupancyRate = capacity[0]?.beds ? Math.min(100, Math.round(((occupied[0]?.guests ?? 0) / capacity[0].beds) * 100)) : 0;
    return ApiResponseHelper.success(res, { monthlyRevenue, popularHostels, bookingStatuses, occupancyRate }, "Reports retrieved");
}));

router.get("/reports/bookings.csv", asyncRoute(async (_req, res) => {
    const rows = await Booking.find().populate("user", "name email").populate("hostel", "name city").sort({ createdAt: -1 }).lean();
    const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const lines = ["Booking ID,Guest,Email,Hostel,City,Check In,Check Out,Guests,Total NPR,Status,Payment Method,Payment Status"];
    for (const row of rows) {
        const user = row.user as unknown as { name?: string; email?: string }; const hostel = row.hostel as unknown as { name?: string; city?: string };
        lines.push([row._id, user?.name, user?.email, hostel?.name, hostel?.city, row.checkIn.toISOString(), row.checkOut.toISOString(), row.guests, row.totalPrice, row.status, row.paymentMethod, row.paymentStatus].map(escape).join(","));
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8"); res.setHeader("Content-Disposition", "attachment; filename=hostel-bookings.csv");
    return res.status(200).send(lines.join("\n"));
}));

router.get("/announcements", asyncRoute(async (_req, res) => {
    const announcements = await Announcement.find()
        .populate("sentBy", "name email")
        .sort({ createdAt: -1 })
        .limit(50);
    return ApiResponseHelper.success(res, announcements, "Announcement history retrieved");
}));

router.post("/announcements", asyncRoute(async (req, res) => {
    const parsed = z.object({
        title: z.string().trim().min(3).max(100),
        message: z.string().trim().min(5).max(500),
        href: z.string().trim().startsWith("/").optional(),
        audience: z.enum(["all", "user", "owner"]).default("all"),
    }).safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, "Enter a valid announcement title and message", 400);
    const userQuery: Record<string, unknown> = { status: { $ne: "suspended" } };
    if (parsed.data.audience !== "all") userQuery.role = parsed.data.audience;
    const users = await User.find(userQuery, "_id").lean();
    const notification = {
        title: parsed.data.title,
        message: parsed.data.message,
        href: parsed.data.href,
    };
    if (users.length) await Notification.insertMany(users.map(user => ({ user: user._id, type: "system", ...notification })));
    const announcement = await Announcement.create({
        sentBy: req.userId,
        ...notification,
        audience: parsed.data.audience,
        recipients: users.length,
    });
    await logAdminAction(req.userId, "announcement.send", "announcement", announcement._id, {
        title: parsed.data.title,
        audience: parsed.data.audience,
        recipients: users.length,
    });
    return ApiResponseHelper.success(res, { recipients: users.length }, "Announcement sent", 201);
}));

router.patch("/bookings/:id", asyncRoute(async (req, res) => {
    const parsed = z.object({ status: z.enum(["pending", "confirmed", "cancelled", "completed"]).optional(), paymentStatus: z.enum(["unpaid", "pending", "paid", "refunded"]).optional() }).refine(value => value.status || value.paymentStatus).safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, "Invalid booking or payment status", 400);
    if (!Types.ObjectId.isValid(String(req.params.id))) return ApiResponseHelper.error(res, "Booking not found", 404);
    const booking = await Booking.findByIdAndUpdate(req.params.id, parsed.data, { new: true }).populate("hostel", "name");
    if (booking) await Notification.create({ user: booking.user, type: "booking", title: "Booking status updated", message: `Your booking is now ${booking.status}.`, href: "/bookings" });
    if(booking)await logAdminAction(req.userId,"booking.update","booking",booking._id,parsed.data);
    return booking ? ApiResponseHelper.success(res, booking, "Booking updated") : ApiResponseHelper.error(res, "Booking not found", 404);
}));

router.get("/", asyncRoute(async (req, res) => {const query:Record<string,unknown>={};if(req.query.search)query.$or=[{name:{$regex:String(req.query.search),$options:"i"}},{city:{$regex:String(req.query.search),$options:"i"}}];if(req.query.moderationStatus)query.moderationStatus=String(req.query.moderationStatus);if(req.query.active)query.active=req.query.active==="true";const data=await Hostel.find(query).populate("owner","name email").sort({createdAt:-1});return ApiResponseHelper.success(res,data,"Hostels retrieved");}));
router.post("/", asyncRoute(async (req, res) => {
    const parsed = hostelInput.safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, parsed.error.issues.map(i => i.message).join(", "), 400);
    const ownership = z.object({
        owner: z.union([z.string().refine(Types.ObjectId.isValid), z.null()]).optional(),
    }).safeParse(req.body);
    if (!ownership.success) return ApiResponseHelper.error(res, "Select a valid owner", 400);
    if (ownership.data.owner && !await User.exists({ _id: ownership.data.owner, role: "owner", status: { $ne: "suspended" } })) {
        return ApiResponseHelper.error(res, "The selected owner is not active", 400);
    }
    const hostel=await Hostel.create({...parsed.data,...ownership.data,moderationStatus:"approved"});
    await logAdminAction(req.userId,"hostel.create","hostel",hostel._id,{name:hostel.name,owner:ownership.data.owner});
    return ApiResponseHelper.success(res, hostel, "Hostel created", 201);
}));
router.put("/:id", asyncRoute(async (req, res) => {
    if (!Types.ObjectId.isValid(String(req.params.id))) return ApiResponseHelper.error(res, "Hostel not found", 404);
    const parsed = hostelUpdateInput.safeParse(req.body);
    if (!parsed.success) return ApiResponseHelper.error(res, parsed.error.issues.map(i => i.message).join(", "), 400);
    const adminParsed=z.object({owner:z.union([z.string().refine(Types.ObjectId.isValid),z.null()]).optional(),moderationStatus:z.enum(["pending","approved","rejected"]).optional(),rejectionReason:z.string().trim().max(500).nullable().optional()}).safeParse(req.body);if(!adminParsed.success)return ApiResponseHelper.error(res,"Invalid owner or moderation data",400);
    if (adminParsed.data.owner && !await User.exists({ _id: adminParsed.data.owner, role: "owner", status: { $ne: "suspended" } })) {
        return ApiResponseHelper.error(res, "The selected owner is not active", 400);
    }
    const current = await Hostel.findById(req.params.id).select("totalBeds availableBeds");
    if (!current) return ApiResponseHelper.error(res, "Hostel not found", 404);
    const nextTotalBeds = parsed.data.totalBeds ?? current.totalBeds;
    const nextAvailableBeds = parsed.data.availableBeds ?? current.availableBeds;
    if (nextAvailableBeds > nextTotalBeds) return ApiResponseHelper.error(res, "Available beds cannot exceed total beds", 400);
    const hostel = await Hostel.findByIdAndUpdate(req.params.id, {...parsed.data,...adminParsed.data}, { new: true, runValidators: true });
    if(hostel)await logAdminAction(req.userId,"hostel.update","hostel",hostel._id,{moderationStatus:hostel.moderationStatus,active:hostel.active});
    if(hostel?.owner&&adminParsed.data.moderationStatus)await Notification.create({user:hostel.owner,type:"system",title:`Property ${adminParsed.data.moderationStatus}`,message:adminParsed.data.moderationStatus==="rejected"?`Your property ${hostel.name} was rejected: ${adminParsed.data.rejectionReason||"Contact support for details."}`:`Your property ${hostel.name} is now ${adminParsed.data.moderationStatus}.`,href:"/owner"});
    return hostel ? ApiResponseHelper.success(res, hostel, "Hostel updated") : ApiResponseHelper.error(res, "Hostel not found", 404);
}));
router.delete("/:id", asyncRoute(async (req, res) => {
    if (!Types.ObjectId.isValid(String(req.params.id))) return ApiResponseHelper.error(res, "Hostel not found", 404);
    const hostel = await Hostel.findByIdAndUpdate(req.params.id,{active:false},{new:true});
    if (!hostel) return ApiResponseHelper.error(res, "Hostel not found", 404);
    await logAdminAction(req.userId,"hostel.archive","hostel",hostel._id,{name:hostel.name});
    return ApiResponseHelper.success(res, hostel, "Hostel archived");
}));

export default router;
