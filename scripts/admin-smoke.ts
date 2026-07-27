import jwt from "jsonwebtoken";
import { connectDatabase } from "../src/config/db.config";
import { env } from "../src/config/env.config";
import { User } from "../src/modules/user/schema/user.schema";
import { Hostel } from "../src/modules/hostel/schema/hostel.schema";
import { AuditLog } from "../src/modules/admin/audit/audit.schema";
import { Notification } from "../src/modules/notification/notification.schema";

type ApiResult<T = unknown> = {
    status: number;
    success: boolean;
    message: string;
    data: T;
    meta?: { total: number };
};

const baseUrl = process.env.SMOKE_API_URL ?? `http://localhost:${env.port}/api/v1`;

async function api<T = unknown>(
    path: string,
    token?: string,
    init: RequestInit = {}
): Promise<{ response: Response; body: ApiResult<T> }> {
    const response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.body ? { "Content-Type": "application/json" } : {}),
            ...init.headers,
        },
    });
    const body = await response.json() as ApiResult<T>;
    return { response, body };
}

function expect(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(`Smoke test failed: ${message}`);
}

async function run() {
    await connectDatabase();
    const admin = await User.findOne({ role: "admin", status: { $ne: "suspended" } });
    if (!admin) throw new Error("An active admin account is required for the smoke test.");

    const adminToken = jwt.sign(
        { userId: String(admin._id), email: admin.email },
        env.jwtSecret,
        { expiresIn: "5m" }
    );
    const marker = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const testEmail = `admin-smoke-${marker}@example.test`;
    let ownerId = "";
    let hostelId = "";

    try {
        const unauthorized = await api("/admin/hostels/stats");
        expect(unauthorized.response.status === 401, "admin endpoints must reject anonymous requests");

        const stats = await api<Record<string, number>>("/admin/hostels/stats", adminToken);
        expect(stats.response.ok && stats.body.success, "admin statistics should load");
        expect("pendingHostels" in stats.body.data && "unpaidBookings" in stats.body.data, "statistics should expose moderation and payment queues");

        const createOwner = await api<{ id: string }>("/admin/users", adminToken, {
            method: "POST",
            body: JSON.stringify({
                name: "Admin Smoke Owner",
                email: testEmail,
                password: "SmokePass123!",
                role: "owner",
                status: "active",
            }),
        });
        expect(createOwner.response.status === 201 && createOwner.body.data.id, "admin should create an owner");
        ownerId = createOwner.body.data.id;

        const ownerToken = jwt.sign(
            { userId: ownerId, email: testEmail },
            env.jwtSecret,
            { expiresIn: "5m" }
        );
        const ownerAccess = await api("/owner/hostels", ownerToken);
        expect(ownerAccess.response.ok, "active owners should reach owner operations");

        const createHostel = await api<{ _id: string; owner: string; moderationStatus: string }>("/admin/hostels", adminToken, {
            method: "POST",
            body: JSON.stringify({
                name: `Admin Smoke Hostel ${marker}`,
                city: "Kathmandu",
                address: "Smoke Test Road, Kathmandu",
                description: "Temporary listing created to verify the complete administration workflow.",
                pricePerNight: 1200,
                totalBeds: 8,
                availableBeds: 8,
                roomTypes: ["mixed-dorm"],
                genderPolicy: "mixed",
                amenities: ["WiFi"],
                images: ["/hostels/hostel-1.svg"],
                featured: false,
                active: true,
                owner: ownerId,
            }),
        });
        expect(createHostel.response.status === 201 && createHostel.body.data.owner === ownerId, "admin should create and assign a hostel");
        expect(createHostel.body.data.moderationStatus === "approved", "admin-created hostels should be approved");
        hostelId = createHostel.body.data._id;

        const publicApproved = await api(`/hostels/${hostelId}`);
        expect(publicApproved.response.ok, "approved listings should be public");

        const makePending = await api(`/admin/hostels/${hostelId}`, adminToken, {
            method: "PUT",
            body: JSON.stringify({ moderationStatus: "pending", active: false }),
        });
        expect(makePending.response.ok, "partial moderation updates should succeed");
        const publicPending = await api(`/hostels/${hostelId}`);
        expect(publicPending.response.status === 404, "pending listings must be hidden publicly");

        const invalidCapacity = await api(`/admin/hostels/${hostelId}`, adminToken, {
            method: "PUT",
            body: JSON.stringify({ availableBeds: 99 }),
        });
        expect(invalidCapacity.response.status === 400, "partial updates must preserve bed-capacity integrity");

        const approve = await api(`/admin/hostels/${hostelId}`, adminToken, {
            method: "PUT",
            body: JSON.stringify({ moderationStatus: "approved", active: true }),
        });
        expect(approve.response.ok, "admins should approve listings");

        for (const endpoint of [
            "/admin/hostels/bookings?page=1",
            "/admin/hostels/reviews?page=1",
            "/admin/hostels/activity?page=1",
            "/admin/hostels/announcements",
            "/admin/users?page=1&limit=10",
            "/admin/hostels/reports",
        ]) {
            const result = await api(endpoint, adminToken);
            expect(result.response.ok && result.body.success, `${endpoint} should load`);
        }

        const protectSelf = await api(`/admin/users/${admin._id}`, adminToken, {
            method: "PUT",
            body: JSON.stringify({ status: "suspended" }),
        });
        expect(protectSelf.response.status === 409, "admins must not suspend their own account");

        const resetOwnerPassword = await api(`/admin/users/${ownerId}`, adminToken, {
            method: "PUT",
            body: JSON.stringify({ password: "NewSmokePass456!" }),
        });
        expect(resetOwnerPassword.response.ok, "admins should reset account passwords");
        const revokedByReset = await api("/owner/hostels", ownerToken);
        expect(revokedByReset.response.status === 401, "password resets must revoke existing sessions");

        const refreshedOwnerToken = jwt.sign(
            { userId: ownerId, email: testEmail, authVersion: 1 },
            env.jwtSecret,
            { expiresIn: "5m" }
        );
        const restoredOwnerAccess = await api("/owner/hostels", refreshedOwnerToken);
        expect(restoredOwnerAccess.response.ok, "the account should accept a session issued after reset");

        const suspendOwner = await api(`/admin/users/${ownerId}`, adminToken, {
            method: "PUT",
            body: JSON.stringify({ status: "suspended" }),
        });
        expect(suspendOwner.response.ok, "admins should suspend an owner");
        const suspendedAccess = await api("/owner/hostels", refreshedOwnerToken);
        expect(suspendedAccess.response.status === 403, "suspension must revoke existing tokens immediately");

        const csv = await fetch(`${baseUrl}/admin/hostels/reports/bookings.csv`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        expect(csv.ok && csv.headers.get("content-type")?.includes("text/csv"), "booking CSV export should work");

        console.log("Admin smoke test passed: RBAC, session revocation, suspension, assignment, moderation, capacity, queues, announcements, reports, audit, and CSV export.");
    } finally {
        const entityIds = [ownerId, hostelId].filter(Boolean);
        if (hostelId) await Hostel.deleteOne({ _id: hostelId });
        if (ownerId) {
            await Notification.deleteMany({ user: ownerId });
            await User.deleteOne({ _id: ownerId });
        } else {
            await User.deleteOne({ email: testEmail });
        }
        if (entityIds.length) await AuditLog.deleteMany({ entityId: { $in: entityIds } });
    }

    process.exit(0);
}

run().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
