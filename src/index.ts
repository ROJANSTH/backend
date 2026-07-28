import { app } from "./app";
import { connectDatabase } from "./config/db.config";
import { env } from "./config/env.config";

const startServer = async () => {
    try {
        await connectDatabase();
        app.listen(env.port, () => {
            console.log(`Server running on http://localhost:${env.port}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};

void startServer();
