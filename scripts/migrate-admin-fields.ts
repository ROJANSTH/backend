import { connectDatabase } from "../src/config/db.config";
import { User } from "../src/modules/user/schema/user.schema";
import { Hostel } from "../src/modules/hostel/schema/hostel.schema";

async function migrateAdminFields() {
    await connectDatabase();
    const [users, authVersions, hostels] = await Promise.all([
        User.updateMany(
            { status: { $exists: false } },
            { $set: { status: "active" } }
        ),
        User.updateMany(
            { authVersion: { $exists: false } },
            { $set: { authVersion: 0 } }
        ),
        Hostel.updateMany(
            { moderationStatus: { $exists: false } },
            { $set: { moderationStatus: "approved", rejectionReason: null } }
        ),
    ]);

    console.log(
        `Migration complete: ${users.modifiedCount} users activated, ${authVersions.modifiedCount} session versions initialized, and ${hostels.modifiedCount} existing hostels approved.`
    );
    process.exit(0);
}

migrateAdminFields().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
