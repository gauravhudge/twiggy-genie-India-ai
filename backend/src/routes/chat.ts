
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

      // Never leave the browser waiting indefinitely for Gemini or MCP.
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(() => {
          const timeoutError = new Error("GENIE_REQUEST_TIMEOUT");
          (timeoutError as Error & { code?: string }).code = "GENIE_REQUEST_TIMEOUT";
          reject(timeoutError);
        }, 35_000);
      });

      let reply: string;
      try {
        reply = await Promise.race([
          runTwiggyAgent({ accessToken, message }),
          timeout
        ]);
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }

      return res.json({
        success: true,
        reply
      });
    } catch (error) {
      console.error("Twiggy Genie chat error:", error);

      const err = error as Error & { status?: number; code?: string };
      if (err.code === "GENIE_REQUEST_TIMEOUT") {
        return res.status(504).json({
          success: false,
          message: "Genie is taking too long to respond. Please try again."
        });
      }

      if (err.status === 503 || err.status === 429) {
        return res.status(503).json({
          success: false,
          message: "Genie's AI service is temporarily busy. Your message was not processed. Please try again in a moment."
        });
      }

      return res.status(500).json({
        success: false,
        message: "Sorry, I couldn't process your request. Please try again."
      });
    }
  }
);

export default router;
