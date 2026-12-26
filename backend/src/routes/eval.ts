
import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { supabase } from "../lib/supabase.js";

const router = Router();

const supabaseUrl = process.env.SUPABASE_URL!;
const anonKey = process.env.SUPABASE_ANON_KEY!;

const authClient = createClient(supabaseUrl, anonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

router.post("/token", async (req, res) => {
  try {
    const { diet, allergens, city, budget } = req.body;

    const allowedDiets = ["veg", "jain", "eggetarian", "nonveg"];

    if (
      !allowedDiets.includes(diet) ||
      !Array.isArray(allergens) ||
      typeof city !== "string" ||
      !city.trim() ||
      typeof budget !== "number" ||
      budget <= 0
    ) {
      return res.status(400).json({
        success: false,
        error: "Provide a valid diet, allergens array, city and positive budget."
      });
    }

    const email = `eval-${randomUUID()}@twiggy.local`;
    const password = `${randomUUID()}Aa1!`;

    const { data: created, error: createError } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true
      });

    if (createError || !created.user) {
      return res.status(500).json({
        success: false,
        error: createError?.message || "Could not create evaluation user."
      });
    }

    const userId = created.user.id;

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({
        id: userId,
        full_name: "Evaluation User",
        city: city.trim(),
        diet,
        allergens,
        default_budget: budget
      });

    if (profileError) {
      await supabase.auth.admin.deleteUser(userId);
      return res.status(500).json({
        success: false,
        error: profileError.message
      });
    }

    const { data: session, error: loginError } =
      await authClient.auth.signInWithPassword({ email, password });

    if (loginError || !session.session) {
      await supabase.auth.admin.deleteUser(userId);
      return res.status(500).json({
        success: false,
        error: loginError?.message || "Could not create access token."
      });
    }

    return res.status(201).json({
      success: true,
      user_id: userId,
      token: session.session.access_token,
      token_type: "Bearer",
      profile: {
        diet,
        allergens,
        city: city.trim(),
        budget
      }
    });
  } catch (error) {
    console.error("Evaluation token error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error."
    });
  }
});

export default router;
