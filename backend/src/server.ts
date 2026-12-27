
import { mcpAuth, mcpNodeHandler } from "./mcp/server.js";
import orderRoutes from "./routes/orders.js";
import cartRoutes from "./routes/cart.js";
import authMiddleware from "./middleware/auth.js";
import evalRoutes from "./routes/eval.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import restaurantRoutes from "./routes/restaurants.js";
import chatRoutes from "./routes/chat.js";
import profileRoutes from "./routes/profile.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173"
}));

app.use(express.json());
app.all("/mcp", mcpAuth, (req, res) => {
  mcpNodeHandler(req, res, req.body);
});

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to Twiggy Genie API"
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    status: "healthy",
    service: "Twiggy Genie Backend"
  });
});

app.use("/api/restaurants", restaurantRoutes);
app.use("/api/eval", evalRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/profile", profileRoutes);

app.get("/api/auth-test", authMiddleware, (req, res) => {
  res.json({
    success: true,
    message: "Authentication successful!",
    user_id: req.userId
  });
});

app.listen(PORT, () => {
  console.log(`Twiggy Genie backend running on port ${PORT}`);
});
