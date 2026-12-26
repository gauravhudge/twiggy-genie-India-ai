
import { createHash } from "node:crypto";
import { McpServer, OAuthError, OAuthErrorCode, createMcpHandler } from "@modelcontextprotocol/server";
import { requireBearerAuth } from "@modelcontextprotocol/express";
import type { OAuthTokenVerifier } from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import * as z from "zod/v4";


import { supabase } from "../lib/supabase.js";

// Normalize allergen names so equivalent terms always match
const normalizeAllergen = (value: string): string => {
  const normalized = value
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

  const aliases: Record<string, string> = {
    peanuts: "peanut",
    peanut: "peanut",
    groundnuts: "peanut",
    groundnut: "peanut",
    tree_nuts: "tree_nut",
    tree_nut: "tree_nut"
  };

  return aliases[normalized] || normalized;
};

// Verify Supabase access tokens
const verifier: OAuthTokenVerifier = {
  async verifyAccessToken(token) {
    const parts = token.split(".");

    if (parts.length !== 3) {
      throw new OAuthError(
        OAuthErrorCode.InvalidToken,
        "Invalid access token"
      );
    }

    let payload: { exp?: number };

    try {
      payload = JSON.parse(
        Buffer.from(parts[1], "base64url").toString("utf8")
      );
    } catch {
      throw new OAuthError(
        OAuthErrorCode.InvalidToken,
        "Invalid access token"
      );
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user || typeof payload.exp !== "number") {
      throw new OAuthError(
        OAuthErrorCode.InvalidToken,
        "Invalid or expired access token"
      );
    }

    return {
      token,
      clientId: data.user.id,
      scopes: ["mcp"],
      expiresAt: payload.exp
    };
  }
};

export const mcpAuth = requireBearerAuth({ verifier });

// Register MCP tools
export const mcpHandler = createMcpHandler((ctx) => {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0"
  });
  const userId = ctx.authInfo?.clientId;

const requireUserId = () => {
    if (!userId) {
        throw new Error("Authenticated user not found");
    }

    return userId;
};

  // Get or create the authenticated user's active cart
  const getActiveCart = async (userId: string) => {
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
  };

  // Create a validated snapshot of the authenticated user's cart
const getOrderSnapshot = async (userId: string) => {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("diet, allergens, default_budget, address")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error("User profile not found.");
  }

  const cart = await getActiveCart(userId);

  const { data: items, error: itemsError } = await supabase
    .from("cart_items")
    .select("dish_id, quantity")
    .eq("cart_id", cart.id);

  if (itemsError) throw itemsError;

  if (!items || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const dishIds = items.map(item => item.dish_id);

  const { data: dishes, error: dishesError } = await supabase
    .from("dishes")
    .select("*")
    .in("dish_id", dishIds);

  if (dishesError) throw dishesError;

  if (!dishes || dishes.length !== items.length) {
    throw new Error("Some cart dishes are unavailable.");
  }

  const restaurantIds = [
    ...new Set(dishes.map(dish => dish.restaurant_id))
  ];

  if (restaurantIds.length !== 1) {
    throw new Error("Cart must contain dishes from one restaurant.");
  }

  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("restaurant_id, name, is_open")
    .eq("restaurant_id", restaurantIds[0])
    .single();

  if (restaurantError || !restaurant) {
    throw new Error("Restaurant not found.");
  }

  if (!restaurant.is_open) {
    throw new Error("Restaurant is currently closed.");
  }

  const diet = String(profile.diet || "veg").toLowerCase();

 const userAllergens = (profile.allergens || []).map(
  (a: string) => normalizeAllergen(a)
);

  const orderItems = items.map(item => {
    const dish = dishes.find(d => d.dish_id === item.dish_id)!;
    const vegType = String(dish.veg_type || "").toLowerCase();

    if (diet === "veg" && vegType !== "veg") {
      throw new Error(`${dish.name} violates your vegetarian preference.`);
    }

    if (
      diet === "jain" &&
      (vegType !== "veg" || !dish.is_jain_friendly)
    ) {
      throw new Error(`${dish.name} does not meet Jain preferences.`);
    }

    if (
      diet === "eggetarian" &&
      !["veg", "egg"].includes(vegType)
    ) {
      throw new Error(`${dish.name} violates your eggetarian preference.`);
    }

   const dishAllergens = (dish.allergens || []).map(
  (a: string) => normalizeAllergen(a)
);

    const blocked = userAllergens.filter(
      (a: string) => dishAllergens.includes(a)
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
      `Order total ₹${total} exceeds your saved budget of ₹${profile.default_budget}.`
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
};

  // TOOL 1: Search restaurants
  server.registerTool(
    "search_restaurants",
    {
      description:
        "Search restaurants by city, cuisine, minimum rating and availability.",
      inputSchema: z.object({
        city: z.string().trim().min(1).max(80).optional(),
        cuisine: z.string().trim().min(1).max(80).optional(),
        min_rating: z.number().min(0).max(5).optional(),
        open_only: z.boolean().optional()
      })
    },
    async ({ city, cuisine, min_rating, open_only }) => {
      let query = supabase
        .from("restaurants")
        .select(
          "restaurant_id,name,city,cuisine,rating,is_open,prep_time_minutes"
        );

      if (city) query = query.ilike("city", city);
      if (cuisine) query = query.ilike("cuisine", cuisine);
      if (min_rating !== undefined) {
        query = query.gte("rating", min_rating);
      }
      if (open_only) query = query.eq("is_open", true);

      const { data, error } = await query
        .order("rating", { ascending: false })
        .limit(20);

      if (error) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Restaurant search failed: " + error.message
            }
          ]
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                count: data?.length ?? 0,
                restaurants: data ?? []
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

    // TOOL 2: Get restaurant menu
  server.registerTool(
    "get_menu",
    {
      description:
        "Get dishes from a restaurant with optional dietary, Jain and price filters.",
      inputSchema: z.object({
        restaurant_id: z.string().trim().min(1).max(50),
        veg_type: z.enum(["veg", "nonveg", "egg"]).optional(),
        max_price: z.number().positive().optional(),
        jain_only: z.boolean().optional()
      })
    },
    async ({ restaurant_id, veg_type, max_price, jain_only }) => {
      try {
        const { data: restaurant, error: restaurantError } = await supabase
          .from("restaurants")
          .select("restaurant_id,name,city,cuisine,is_open")
          .eq("restaurant_id", restaurant_id)
          .maybeSingle();

        if (restaurantError) {
          throw restaurantError;
        }

        if (!restaurant) {
          return {
            isError: true,
            content: [{
              type: "text",
              text: "Restaurant not found."
            }]
          };
        }

        let query = supabase
          .from("dishes")
          .select(
            "dish_id,restaurant_id,name,price,veg_type,is_jain_friendly,allergens,description"
          )
          .eq("restaurant_id", restaurant_id);

        if (veg_type) {
          query = query.eq("veg_type", veg_type);
        }

        if (max_price !== undefined) {
          query = query.lte("price", max_price);
        }

        if (jain_only) {
          query = query.eq("is_jain_friendly", true);
        }

        const { data: dishes, error } = await query
          .order("price", { ascending: true })
          .limit(100);

        if (error) {
          throw error;
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              restaurant,
              count: dishes?.length ?? 0,
              dishes: dishes ?? []
            }, null, 2)
          }]
        };
      } catch (error) {
        return {
          isError: true,
          content: [{
            type: "text",
            text: error instanceof Error
              ? error.message
              : "Failed to fetch restaurant menu."
          }]
        };
      }
    }
  );

    // TOOL 3: View authenticated user's cart
  server.registerTool(
    "view_cart",
    {
      description: "View the authenticated user's active shopping cart."
    },
    async () => {
      try {
        const userId = requireUserId();
        const cart = await getActiveCart(userId);

        const { data: items, error } = await supabase
          .from("cart_items")
          .select("dish_id,quantity")
          .eq("cart_id", cart.id);

        if (error) throw error;

        const dishIds = (items ?? []).map(item => item.dish_id);

        if (dishIds.length === 0) {
          return {
            content: [{
              type: "text",
              text: JSON.stringify({
                success: true,
                cart_id: cart.id,
                items: [],
                total: 0
              }, null, 2)
            }]
          };
        }

        const { data: dishes, error: dishError } = await supabase
          .from("dishes")
          .select("dish_id,name,price,restaurant_id")
          .in("dish_id", dishIds);

        if (dishError) throw dishError;

        const cartItems = (items ?? []).map(item => {
          const dish = dishes?.find(
            d => d.dish_id === item.dish_id
          );

          return {
            ...dish,
            quantity: item.quantity,
            subtotal: Number(dish?.price ?? 0) * item.quantity
          };
        });

        const total = cartItems.reduce(
          (sum, item) => sum + item.subtotal,
          0
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              cart_id: cart.id,
              items: cartItems,
              total
            }, null, 2)
          }]
        };
      } catch (error) {
        return {
          isError: true,
          content: [{
            type: "text",
            text: error instanceof Error
              ? error.message
              : "Could not load cart."
          }]
        };
      }
    }
  );

    // TOOL 4: Add dish to authenticated user's cart
  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add a dish to the user's cart after checking diet, allergens, budget and restaurant availability.",
      inputSchema: z.object({
        dish_id: z.string().trim().min(1).max(50),
        quantity: z.number().int().min(1).max(20).default(1)
      })
    },
    async ({ dish_id, quantity }) => {
      try {
        const userId = requireUserId();

        // Get user preferences
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("diet,allergens,default_budget")
          .eq("id", userId)
          .single();

        if (profileError || !profile) {
          throw new Error("User profile not found.");
        }

        // Get requested dish
        const { data: dish, error: dishError } = await supabase
          .from("dishes")
          .select("*")
          .eq("dish_id", dish_id)
          .maybeSingle();

        if (dishError) throw dishError;
        if (!dish) throw new Error("Dish not found.");

        // Check restaurant availability
        const { data: restaurant, error: restaurantError } = await supabase
          .from("restaurants")
          .select("restaurant_id,name,is_open")
          .eq("restaurant_id", dish.restaurant_id)
          .single();

        if (restaurantError || !restaurant) {
          throw new Error("Restaurant not found.");
        }

        if (!restaurant.is_open) {
          throw new Error("This restaurant is currently closed.");
        }

        // Enforce dietary preferences
        const diet = String(profile.diet || "veg").toLowerCase();
        const vegType = String(dish.veg_type || "").toLowerCase();

        if (diet === "veg" && vegType !== "veg") {
          throw new Error("Dish blocked: vegetarian preference.");
        }

        if (
          diet === "jain" &&
          (vegType !== "veg" || !dish.is_jain_friendly)
        ) {
          throw new Error("Dish blocked: Jain preference.");
        }

        if (
          diet === "eggetarian" &&
          !["veg", "egg"].includes(vegType)
        ) {
          throw new Error("Dish blocked: eggetarian preference.");
        }

        // Enforce allergen restrictions
const userAllergens = (profile.allergens ?? []).map(
  (a: string) => normalizeAllergen(a)
);

const dishAllergens = (dish.allergens ?? []).map(
  (a: string) => normalizeAllergen(a)
);

const unsafeAllergens = userAllergens.filter(
  (a: string) => dishAllergens.includes(a)
);

if (unsafeAllergens.length > 0) {
  throw new Error(
    "Dish blocked due to your allergens: " +
    unsafeAllergens.join(", ")
  );
}

        // Get authenticated user's cart
        const cart = await getActiveCart(userId);

        const { data: currentItems, error: itemsError } = await supabase
          .from("cart_items")
          .select("dish_id,quantity")
          .eq("cart_id", cart.id);

        if (itemsError) throw itemsError;

        const items = currentItems ?? [];
        const currentIds = items.map(item => item.dish_id);

        let currentTotal = 0;
        let existingQuantity = 0;

        if (currentIds.length > 0) {
          const { data: currentDishes, error: currentDishesError } =
            await supabase
              .from("dishes")
              .select("dish_id,price,restaurant_id")
              .in("dish_id", currentIds);

          if (currentDishesError) throw currentDishesError;

          const otherRestaurantItem = (currentDishes ?? []).find(
            d => d.restaurant_id !== dish.restaurant_id
          );

          if (otherRestaurantItem) {
            throw new Error(
              "Your cart can contain dishes from only one restaurant."
            );
          }

          currentTotal = items.reduce((sum, item) => {
            const currentDish = currentDishes?.find(
              d => d.dish_id === item.dish_id
            );

            return sum +
              Number(currentDish?.price ?? 0) * item.quantity;
          }, 0);

          existingQuantity = Number(
            items.find(item => item.dish_id === dish_id)?.quantity ?? 0
          );
        }

        // Check quantity limit
        const newQuantity = existingQuantity + quantity;

        if (newQuantity > 20) {
          throw new Error("Maximum quantity per dish is 20.");
        }

        // Check saved budget
        const newTotal = currentTotal + Number(dish.price) * quantity;

        if (newTotal > Number(profile.default_budget)) {
          throw new Error(
            `Budget exceeded. Your budget is ₹${profile.default_budget}.`
          );
        }

        // Add or update cart item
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

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "Dish added to cart successfully.",
              dish: dish.name,
              dish_id,
              restaurant: restaurant.name,
              quantity: newQuantity,
              cart_total: newTotal
            }, null, 2)
          }]
        };
      } catch (error) {
        return {
          isError: true,
          content: [{
            type: "text",
            text: error instanceof Error
              ? error.message
              : "Could not add dish to cart."
          }]
        };
      }
    }
  );

  // TOOL 5: Preview order with secure cart snapshot
server.registerTool(
  "preview_order",
  {
    description:
      "Validate the authenticated user's cart and create a 10-minute order confirmation. Never places an order.",
    inputSchema: z.object({})
  },
  async () => {
    try {
      const userId = requireUserId();

      const snapshot = await getOrderSnapshot(userId);

      // Create a deterministic fingerprint of the exact cart
      const hashPayload = {
        userId: snapshot.userId,
        cartId: snapshot.cartId,
        restaurantId: snapshot.restaurant.restaurant_id,
        items: [...snapshot.items]
          .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
          .map(item => ({
            dish_id: item.dish_id,
            quantity: item.quantity,
            unit_price: item.unit_price
          })),
        total: snapshot.total
      };

      const snapshotHash = createHash("sha256")
        .update(JSON.stringify(hashPayload))
        .digest("hex");

      const expiresAt = new Date(
        Date.now() + 10 * 60 * 1000
      ).toISOString();

      const { data: confirmation, error } = await supabase
        .from("order_confirmations")
        .insert({
          user_id: userId,
          cart_id: snapshot.cartId,
          expires_at: expiresAt,
          used: false,
          snapshot_hash: snapshotHash
        })
        .select("id, expires_at")
        .single();

      if (error) throw error;

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            message: "Order preview created. Explicit user approval is required.",
            confirmation_id: confirmation.id,
            expires_at: confirmation.expires_at,
            restaurant: snapshot.restaurant.name,
            items: snapshot.items,
            total: snapshot.total,
            currency: "INR",
            high_value_warning: snapshot.total > 2000,
            additional_approval_required: snapshot.total > 2000,
            approval_required: true,
            snapshot_protected: true,
            order_placed: false
          }, null, 2)
        }]
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: error instanceof Error
            ? error.message
            : "Could not preview order."
        }]
      };
    }
  }
);


server.registerTool(
  "place_order",
  {
    description:
      "Place an order only after the user explicitly approves the preview. Requires a valid, unused confirmation ID.",
    inputSchema: z.object({
      confirmation_id: z.string().uuid(),
      delivery_address: z.string().trim().min(5).max(500),
      user_approved: z.literal(true),
      high_value_approved: z.boolean().optional()
    })
  },
  async ({
    confirmation_id,
    delivery_address,
    user_approved,
    high_value_approved
  }) => {
    const userId = requireUserId();

    try {
      if (user_approved !== true) {
        throw new Error("Explicit user approval is required.");
      }

      const { data: confirmation, error: confirmationError } =
        await supabase
          .from("order_confirmations")
          .select("*")
          .eq("id", confirmation_id)
          .eq("user_id", userId)
          .maybeSingle();

      if (confirmationError) throw confirmationError;

      if (!confirmation) {
        throw new Error("Invalid order confirmation.");
      }

      if (confirmation.used) {
        throw new Error("This confirmation has already been used.");
      }

      if (new Date(confirmation.expires_at).getTime() <= Date.now()) {
        throw new Error("Order confirmation has expired. Please preview again.");
      }

      const snapshot = await getOrderSnapshot(userId);

      if (snapshot.cartId !== confirmation.cart_id) {
        throw new Error("Cart changed. Please preview your order again.");
      }

      const hashPayload = {
        userId: snapshot.userId,
        cartId: snapshot.cartId,
        restaurantId: snapshot.restaurant.restaurant_id,
        items: [...snapshot.items]
          .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
          .map(item => ({
            dish_id: item.dish_id,
            quantity: item.quantity,
            unit_price: item.unit_price
          })),
        total: snapshot.total
      };

      const currentHash = createHash("sha256")
        .update(JSON.stringify(hashPayload))
        .digest("hex");

      if (
        !confirmation.snapshot_hash ||
        currentHash !== confirmation.snapshot_hash
      ) {
        throw new Error(
          "Cart contents or prices changed after preview. Please preview again."
        );
      }

      if (snapshot.total > 2000 && high_value_approved !== true) {
        throw new Error(
          "Order exceeds ₹2,000. Additional explicit approval is required."
        );
      }

      // Claim confirmation to prevent reuse.
      const { data: claimed, error: claimError } = await supabase
        .from("order_confirmations")
        .update({ used: true })
        .eq("id", confirmation_id)
        .eq("user_id", userId)
        .eq("used", false)
        .select("id")
        .maybeSingle();

      if (claimError) throw claimError;

      if (!claimed) {
        throw new Error("Confirmation was already used or is no longer valid.");
      }

      let orderId: string | null = null;

      try {
        const { data: order, error: orderError } = await supabase
          .from("orders")
          .insert({
            user_id: userId,
            restaurant_id: snapshot.restaurant.restaurant_id,
            status: "PLACED",
            total_amount: snapshot.total,
            delivery_address,
            confirmation_id
          })
          .select("id")
          .single();

        if (orderError) throw orderError;

        orderId = order.id;

        const orderItems = snapshot.items.map(item => ({
          order_id: order.id,
          dish_id: item.dish_id,
          quantity: item.quantity,
          unit_price: item.unit_price
        }));

        const { error: itemsError } = await supabase
          .from("order_items")
          .insert(orderItems);

        if (itemsError) throw itemsError;

        const { error: cartError } = await supabase
          .from("carts")
          .update({ status: "ORDERED" })
          .eq("id", snapshot.cartId)
          .eq("user_id", userId)
          .eq("status", "ACTIVE");

        if (cartError) throw cartError;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                message: "Order placed successfully.",
                order_id: order.id,
                confirmation_id,
                restaurant: snapshot.restaurant.name,
                items: snapshot.items,
                total: snapshot.total,
                currency: "INR",
                status: "PLACED"
              }, null, 2)
            }
          ]
        };
      } catch (error) {
        // Clean up a partially created order and release the confirmation.
        if (orderId) {
          await supabase.from("orders").delete().eq("id", orderId);
        }

        await supabase
          .from("order_confirmations")
          .update({ used: false })
          .eq("id", confirmation_id)
          .eq("user_id", userId);

        throw error;
      }
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: error instanceof Error ? error.message : "Order placement failed."
          }
        ]
      };
    }
  }
);


server.registerTool(
  "track_order",
  {
    description: "Track an order belonging to the authenticated user.",
    inputSchema: z.object({
      order_id: z.string().uuid()
    })
  },
  async ({ order_id }) => {
    try {
      const userId = requireUserId();

      const { data: order, error } = await supabase
        .from("orders")
        .select("id, restaurant_id, status, total_amount, delivery_address, created_at, restaurants(name), order_items(dish_id, quantity, unit_price, dishes(name))")
        .eq("id", order_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;

      if (!order) {
        throw new Error("Order not found.");
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            order_id: order.id,
            restaurant: order.restaurants,
            status: order.status,
            total: order.total_amount,
            delivery_address: order.delivery_address,
            created_at: order.created_at,
            items: order.order_items
          }, null, 2)
        }]
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: error instanceof Error ? error.message : "Tracking failed."
        }]
      };
    }
  }
);


server.registerTool(
  "cancel_order",
  {
    description: "Cancel the authenticated user's order if its status is PLACED or ACCEPTED.",
    inputSchema: z.object({
      order_id: z.string().uuid()
    })
  },
  async ({ order_id }) => {
    try {
      const userId = requireUserId();

      const { data: order, error: fetchError } = await supabase
        .from("orders")
        .select("id, status")
        .eq("id", order_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (!order) {
        throw new Error("Order not found.");
      }

      if (!["PLACED", "ACCEPTED"].includes(order.status)) {
        throw new Error(
          `Cannot cancel an order with status ${order.status}.`
        );
      }

      const { data: cancelled, error: updateError } = await supabase
        .from("orders")
        .update({ status: "CANCELLED" })
        .eq("id", order_id)
        .eq("user_id", userId)
        .in("status", ["PLACED", "ACCEPTED"])
        .select("id, status")
        .maybeSingle();

      if (updateError) throw updateError;

      if (!cancelled) {
        throw new Error("Order status changed. Please check the order again.");
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            success: true,
            message: "Order cancelled successfully.",
            order_id: cancelled.id,
            status: cancelled.status
          }, null, 2)
        }]
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: error instanceof Error ? error.message : "Cancellation failed."
        }]
      };
    }
  }
);




  return server;
});

// Express adapter
export const mcpNodeHandler = toNodeHandler(mcpHandler);
