import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();
router.use(authMiddleware);

const profileSchema = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().trim().min(1)).max(30),
  city: z.string().trim().min(2).max(100),
  budget: z.number().positive().max(100000),
  address: z.string().trim().max(500).optional()
});

router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, city, diet, allergens, default_budget, address")
    .eq("id", req.userId!)
    .single();

  if (error || !data) {
    return res.status(404).json({ success: false, message: "Profile not found" });
  }

  return res.json({
    success: true,
    profile: {
      ...data,
      budget: Number(data.default_budget || 0)
    }
  });
});

router.patch("/", async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Please provide valid profile details." });
  }

  const { diet, allergens, city, budget, address } = parsed.data;
  const updates: Record<string, unknown> = {
    diet,
    allergens,
    city,
    default_budget: budget
  };
  if (address !== undefined) updates.address = address;

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", req.userId!)
    .select("id, full_name, city, diet, allergens, default_budget, address")
    .single();

  if (error || !data) {
    console.error("Profile update error:", error);
    return res.status(500).json({ success: false, message: "Could not update profile." });
  }

  return res.json({
    success: true,
    message: "Profile updated successfully.",
    profile: { ...data, budget: Number(data.default_budget || 0) }
  });
});

export default router;
