
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();

router.use(authMiddleware);

async function getActiveCart(userId: string) {
  const { data: existing, error } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (error) throw error;
  if (existing) return existing;

  const { data: created, error: createError } = await supabase
    .from("carts")
    .insert({ user_id: userId, status: "ACTIVE" })
    .select("id")
    .single();

  if (createError) throw createError;
  return created;
}

// VIEW CART
router.get("/", async (req, res) => {
  try {
    const cart = await getActiveCart(req.userId!);

    const { data: items, error } = await supabase
      .from("cart_items")
      .select("dish_id, quantity")
      .eq("cart_id", cart.id);

    if (error) throw error;

    const dishIds = (items || []).map(item => item.dish_id);

    if (dishIds.length === 0) {
      return res.json({
        success: true,
        cart_id: cart.id,
        items: [],
        total: 0
      });
    }

    const { data: dishes, error: dishError } = await supabase
      .from("dishes")
      .select("dish_id, name, price, restaurant_id")
      .in("dish_id", dishIds);

    if (dishError) throw dishError;

    const cartItems = (items || []).map(item => {
      const dish = dishes?.find(d => d.dish_id === item.dish_id);

      return {
        ...dish,
        quantity: item.quantity,
        subtotal: Number(dish?.price || 0) * item.quantity
      };
    });

    const total = cartItems.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    return res.json({
      success: true,
      cart_id: cart.id,
      items: cartItems,
      total
    });
  } catch (error) {
    console.error("View cart error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load cart"
    });
  }
});

// ADD ITEM TO CART
router.post("/items", async (req, res) => {
  try {
    const schema = z.object({
      dish_id: z.string().min(1),
      quantity: z.number().int().min(1).max(20).default(1)
    });

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid dish or quantity"
      });
    }

    const { dish_id, quantity } = parsed.data;
    const userId = req.userId!;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("diet, allergens, default_budget")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      return res.status(404).json({
        success: false,
        message: "User profile not found"
      });
    }

    const { data: dish, error: dishError } = await supabase
      .from("dishes")
      .select("*")
      .eq("dish_id", dish_id)
      .single();

    if (dishError || !dish) {
      return res.status(404).json({
        success: false,
        message: "Dish not found"
      });
    }

    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("restaurant_id, name, is_open")
      .eq("restaurant_id", dish.restaurant_id)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
    }

    if (!restaurant.is_open) {
      return res.status(400).json({
        success: false,
        message: "This restaurant is currently closed"
      });
    }

    const diet = String(profile.diet || "veg").toLowerCase();
    const vegType = String(dish.veg_type || "").toLowerCase();

    if (diet === "veg" && vegType !== "veg") {
      return res.status(400).json({
        success: false,
        message: "This dish does not match your vegetarian preference"
      });
    }

    if (
      diet === "jain" &&
      (vegType !== "veg" || !dish.is_jain_friendly)
    ) {
      return res.status(400).json({
        success: false,
        message: "This dish does not meet Jain food preferences"
      });
    }

    if (
      diet === "eggetarian" &&
      !["veg", "egg"].includes(vegType)
    ) {
      return res.status(400).json({
        success: false,
        message: "This dish does not match your eggetarian preference"
      });
    }

    const userAllergens = (profile.allergens || []).map(
      (a: string) => a.toLowerCase()
    );

    const dishAllergens = (dish.allergens || []).map(
      (a: string) => a.toLowerCase()
    );

    const unsafeAllergens = userAllergens.filter(
      (a: string) => dishAllergens.includes(a)
    );

    if (unsafeAllergens.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Dish blocked because it contains your listed allergens",
        blocked_allergens: unsafeAllergens
      });
    }

    const cart = await getActiveCart(userId);

    const { data: currentItems, error: itemsError } = await supabase
      .from("cart_items")
      .select("dish_id, quantity")
      .eq("cart_id", cart.id);

    if (itemsError) throw itemsError;

    const currentIds = (currentItems || []).map(item => item.dish_id);

    let currentTotal = 0;
    let existingQuantity = 0;

    if (currentIds.length > 0) {
      const { data: currentDishes, error: currentDishesError } =
        await supabase
          .from("dishes")
          .select("dish_id, price, restaurant_id")
          .in("dish_id", currentIds);

      if (currentDishesError) throw currentDishesError;

      const otherRestaurantItem = (currentDishes || []).find(
        d => d.restaurant_id !== dish.restaurant_id
      );

      if (otherRestaurantItem) {
        return res.status(400).json({
          success: false,
          message: "Your cart can contain dishes from only one restaurant"
        });
      }

      currentTotal = (currentItems || []).reduce((sum, item) => {
        const currentDish = currentDishes?.find(
          d => d.dish_id === item.dish_id
        );

        return sum + Number(currentDish?.price || 0) * item.quantity;
      }, 0);

      existingQuantity = Number(
        currentItems?.find(item => item.dish_id === dish_id)?.quantity || 0
      );
    }

    const newQuantity = existingQuantity + quantity;

    if (newQuantity > 20) {
      return res.status(400).json({
        success: false,
        message: "Maximum quantity per dish is 20"
      });
    }

    const newTotal = currentTotal + Number(dish.price) * quantity;

    if (newTotal > Number(profile.default_budget)) {
      return res.status(400).json({
        success: false,
        message: "Adding this dish exceeds your saved budget",
        budget: Number(profile.default_budget),
        cart_total: newTotal
      });
    }

    const { error: addError } = await supabase
      .from("cart_items")
      .upsert(
        {
          cart_id: cart.id,
          dish_id,
          quantity: newQuantity
        },
        { onConflict: "cart_id,dish_id" }
      );

    if (addError) throw addError;

    return res.status(201).json({
      success: true,
      message: "Dish added to cart",
      dish: dish.name,
      quantity: newQuantity,
      cart_total: newTotal
    });
  } catch (error) {
    console.error("Add to cart error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not add dish to cart"
    });
  }
});

// REMOVE ITEM FROM CART
router.delete("/items/:dishId", async (req, res) => {
  try {
    const cart = await getActiveCart(req.userId!);

    const { error } = await supabase
      .from("cart_items")
      .delete()
      .eq("cart_id", cart.id)
      .eq("dish_id", req.params.dishId);

    if (error) throw error;

    return res.json({
      success: true,
      message: "Dish removed from cart"
    });
  } catch (error) {
    console.error("Remove cart item error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not remove dish"
    });
  }
});

export default router;
