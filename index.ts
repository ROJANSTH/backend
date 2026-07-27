import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "path";
import { connectDatabase } from "./src/config/db.config";
import { env } from "./src/config/env.config";
import routes from "./src/routes";
import { ApiResponseHelper } from "./src/utils/apihelper.util";

const app = express();

app.use(
    cors({
        origin: env.clientUrl,
        credentials: true,
    })
);
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/health", (_req, res) => {
    return ApiResponseHelper.success(res, { status: "ok" }, "Server is running");
});

app.use("/api/v1", routes);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(error);
    return ApiResponseHelper.error(res, "An unexpected server error occurred", 500);
});

app.use((_req, res) => {
    return ApiResponseHelper.error(res, "Route not found", 404);
});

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

startServer();
