
import { Router, Request, Response } from "express";
import authMiddleware from "../middleware/auth.js";
import { runTwiggyAgent } from "../agent/gemini.js";

const router = Router();

router.post(
  "/",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const message = req.body?.message;

      if (typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid message."
        });
      }

      const authHeader = req.headers.authorization;

      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          message: "Authentication token required."
        });
      }

      const accessToken = authHeader.slice(7);

      const reply = await runTwiggyAgent({
        accessToken,
        message
      });

      return res.json({
        success: true,
        reply
      });
    } catch (error) {
      console.error("Twiggy Genie chat error:", error);

      return res.status(500).json({
        success: false,
        message: "Sorry, I couldn't process your request. Please try again."
      });
    }
  }
);

export default router;
