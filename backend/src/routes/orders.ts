
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import authMiddleware from "../middleware/auth.js";
import { findBlockedAllergens } from "../lib/foodSafety.js";

const router = Router();

router.use(authMiddleware);

async function getOrderSnapshot(userId: string) {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("diet, allergens, default_budget, address")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error("User profile not found");
  }

  const { data: cart, error: cartError } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (cartError) throw cartError;
  if (!cart) throw new Error("Your cart is empty");

  const { data: items, error: itemsError } = await supabase
    .from("cart_items")
    .select("dish_id, quantity")
    .eq("cart_id", cart.id);

  if (itemsError) throw itemsError;
  if (!items || items.length === 0) {
    throw new Error("Your cart is empty");
  }

  const dishIds = items.map(item => item.dish_id);

  const { data: dishes, error: dishesError } = await supabase
    .from("dishes")
    .select("*")
    .in("dish_id", dishIds);

  if (dishesError) throw dishesError;
  if (!dishes || dishes.length !== items.length) {
    throw new Error("Some cart dishes are unavailable");
  }

  const restaurantIds = [
    ...new Set(dishes.map(dish => dish.restaurant_id))
  ];

  if (restaurantIds.length !== 1) {
    throw new Error("Cart must contain dishes from one restaurant");
  }

  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("restaurant_id, name, is_open")
    .eq("restaurant_id", restaurantIds[0])
    .single();

  if (restaurantError || !restaurant) {
    throw new Error("Restaurant not found");
  }

  if (!restaurant.is_open) {
    throw new Error("Restaurant is currently closed");
  }

  const diet = String(profile.diet || "veg").toLowerCase();
  const userAllergens = profile.allergens || [];

  const orderItems = items.map(item => {
    const dish = dishes.find(d => d.dish_id === item.dish_id)!;
    const vegType = String(dish.veg_type || "").toLowerCase();

    if (diet === "veg" && vegType !== "veg") {
      throw new Error(`${dish.name} violates your vegetarian preference`);
    }

    if (
      diet === "jain" &&
      (vegType !== "veg" || !dish.is_jain_friendly)
    ) {
      throw new Error(`${dish.name} does not meet Jain preferences`);
    }

    if (
      diet === "eggetarian" &&
      !["veg", "egg"].includes(vegType)
    ) {
      throw new Error(`${dish.name} violates your eggetarian preference`);
    }

    const blocked = findBlockedAllergens(
      userAllergens,
      dish.allergens || []
    );

    if (blocked.length > 0) {
      throw new Error(
        `${dish.name} contains your listed allergen: ${blocked.join(", ")}`
      );
    }

    return {
      dish_id: dish.dish_id,
      name: dish.name,
      quantity: item.quantity,
      unit_price: Number(dish.price),
      subtotal: Number(dish.price) * item.quantity
    };
  });

  const total = orderItems.reduce(
    (sum, item) => sum + item.subtotal,
    0
  );

  if (total > Number(profile.default_budget)) {
    throw new Error(
      `Order total ₹${total} exceeds your saved budget of ₹${profile.default_budget}`
    );
  }

  return {
    userId,
    cartId: cart.id,
    profile,
    restaurant,
    items: orderItems,
    total
  };
}

// PREVIEW ORDER
router.post("/preview", async (req, res) => {
  try {
    const snapshot = await getOrderSnapshot(req.userId!);

    const { data: confirmation, error } = await supabase
      .from("order_confirmations")
      .insert({
        user_id: req.userId!,
        cart_id: snapshot.cartId,
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        used: false
      })
      .select("id, expires_at")
      .single();

    if (error) throw error;

    return res.json({
      success: true,
      message: "Order preview created. Explicit approval is required.",
      confirmation_id: confirmation.id,
      expires_at: confirmation.expires_at,
      restaurant: snapshot.restaurant.name,
      items: snapshot.items,
      total: snapshot.total,
      currency: "INR",
      high_value_warning: snapshot.total > 2000,
      approval_required: true
    });
  } catch (error) {
    console.error("Order preview error:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : "Could not preview order"
    });
  }
});

// PLACE ORDER - REQUIRES VALID PREVIEW CONFIRMATION
router.post("/place", async (req, res) => {
  try {
    const schema = z.object({
      confirmation_id: z.string().uuid(),
      delivery_address: z.string().trim().min(5).max(500),
      high_value_approved: z.boolean().optional().default(false)
    });

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Valid confirmation ID and delivery address are required"
      });
    }

    const { confirmation_id, delivery_address, high_value_approved } = parsed.data;

    const { data: confirmation, error: confirmationError } =
      await supabase
        .from("order_confirmations")
        .select("*")
        .eq("id", confirmation_id)
        .eq("user_id", req.userId!)
        .eq("used", false)
        .single();

    if (confirmationError || !confirmation) {
      return res.status(400).json({
        success: false,
        message: "Invalid, used, or unavailable confirmation ID"
      });
    }

    if (new Date(confirmation.expires_at).getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        message: "Order confirmation has expired. Preview your order again."
      });
    }

    const snapshot = await getOrderSnapshot(req.userId!);

    if (snapshot.total > 2000 && !high_value_approved) {
      return res.status(400).json({
        success: false,
        message: "This order exceeds ₹2,000 and requires additional explicit approval."
      });
    }

    if (snapshot.cartId !== confirmation.cart_id) {
      return res.status(400).json({
        success: false,
        message: "Cart changed after preview. Please preview again."
      });
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        user_id: req.userId!,
        restaurant_id: snapshot.restaurant.restaurant_id,
        status: "PLACED",
        total_amount: snapshot.total,
        delivery_address,
        confirmation_id
      })
      .select("id, status, total_amount, created_at")
      .single();

    if (orderError) throw orderError;

    const { error: orderItemsError } = await supabase
      .from("order_items")
      .insert(
        snapshot.items.map(item => ({
          order_id: order.id,
          dish_id: item.dish_id,
          quantity: item.quantity,
          unit_price: item.unit_price
        }))
      );

    if (orderItemsError) {
      await supabase.from("orders").delete().eq("id", order.id);
      throw orderItemsError;
    }

    const { error: confirmationUpdateError } = await supabase
      .from("order_confirmations")
      .update({ used: true })
      .eq("id", confirmation_id)
      .eq("user_id", req.userId!)
      .eq("used", false);

    if (confirmationUpdateError) {
      await supabase.from("orders").delete().eq("id", order.id);
      throw confirmationUpdateError;
    }

    const { error: cartUpdateError } = await supabase
      .from("carts")
      .update({ status: "ORDERED" })
      .eq("id", snapshot.cartId)
      .eq("user_id", req.userId!);

    if (cartUpdateError) {
      console.error("Cart status update error:", cartUpdateError);
    }

    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      order
    });
  } catch (error) {
    console.error("Place order error:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : "Could not place order"
    });
  }
});

// LIST THE AUTHENTICATED USER'S ORDERS
router.get("/", async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from("orders")
      .select("id, status, total_amount, delivery_address, created_at, restaurant_id")
      .eq("user_id", req.userId!)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    return res.json({ success: true, orders: orders || [] });
  } catch (error) {
    console.error("Order history error:", error);
    return res.status(500).json({ success: false, message: "Could not load order history" });
  }
});

// TRACK ORDER
router.get("/:orderId", async (req, res) => {
  try {
    const { data: order, error } = await supabase
      .from("orders")
      .select("id, status, total_amount, delivery_address, created_at, restaurant_id")
      .eq("id", req.params.orderId)
      .eq("user_id", req.userId!)
      .single();

    if (error || !order) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }

    const { data: items, error: itemsError } = await supabase
      .from("order_items")
      .select("dish_id, quantity, unit_price")
      .eq("order_id", order.id);

    if (itemsError) throw itemsError;

    return res.json({
      success: true,
      order,
      items
    });
  } catch (error) {
    console.error("Track order error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not track order"
    });
  }
});

// CANCEL ORDER
router.post("/:orderId/cancel", async (req, res) => {
  try {
    const { data: order, error } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", req.params.orderId)
      .eq("user_id", req.userId!)
      .single();

    if (error || !order) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }

    if (!["PLACED", "ACCEPTED"].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: "This order can no longer be cancelled"
      });
    }

    const { data: updated, error: updateError } = await supabase
      .from("orders")
      .update({ status: "CANCELLED" })
      .eq("id", order.id)
      .eq("user_id", req.userId!)
      .select("id, status")
      .single();

    if (updateError) throw updateError;

    return res.json({
      success: true,
      message: "Order cancelled successfully",
      order: updated
    });
  } catch (error) {
    console.error("Cancel order error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not cancel order"
    });
  }
});

export default router;
