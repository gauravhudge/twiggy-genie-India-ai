
import { Router } from "express";
import { supabase } from "../lib/supabase.js";

const router = Router();

// Search restaurants
router.get("/", async (req, res) => {
  try {
    const city = String(req.query.city || "");
    const cuisine = String(req.query.cuisine || "");
    const minRating = Number(req.query.min_rating || 0);
    const openOnly = req.query.open_only !== "false";

    let query = supabase
      .from("restaurants")
      .select("*")
      .gte("rating", minRating)
      .order("rating", { ascending: false });

    if (city) query = query.ilike("city", `%${city}%`);
    if (cuisine) query = query.ilike("cuisine", `%${cuisine}%`);
    if (openOnly) query = query.eq("is_open", true);

    const { data, error } = await query.limit(50);

    if (error) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }

    return res.json({
      success: true,
      count: data.length,
      restaurants: data
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Restaurant search failed"
    });
  }
});

// Get restaurant menu
router.get("/:id/menu", async (req, res) => {
  try {
    const restaurantId = req.params.id;
    const vegType = String(req.query.veg_type || "");
    const maxPrice = Number(req.query.max_price || 0);
    const jainOnly = req.query.jain_only === "true";

    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (restaurantError) {
      return res.status(500).json({
        success: false,
        message: restaurantError.message
      });
    }

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
    }

    let query = supabase
      .from("dishes")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("name");

    if (vegType) query = query.eq("veg_type", vegType);
    if (maxPrice > 0) query = query.lte("price", maxPrice);
    if (jainOnly) query = query.eq("is_jain_friendly", true);

    const { data: dishes, error } = await query.limit(200);

    if (error) {
      return res.status(500).json({
        success: false,
        message: error.message
      });
    }

    return res.json({
      success: true,
      restaurant,
      count: dishes.length,
      dishes
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Menu retrieval failed"
    });
  }
});

export default router;
