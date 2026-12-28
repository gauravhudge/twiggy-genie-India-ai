import { NextResponse } from "next/server";
import sql from "@/backend/lib/db";
import { requireUser } from "@/backend/lib/auth";
import { dishAllowedForUser, sanitizeRestaurant } from "@/backend/lib/commerce";
import { computeEtaMinutes } from "@/backend/lib/eta";


export async function GET(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const city = url.searchParams.get("city") || user.city;
  const cuisine = url.searchParams.get("cuisine");
  const maxPrice = url.searchParams.get("max_price");
  const minRating = url.searchParams.get("min_rating");
  const maxEta = url.searchParams.get("max_eta_minutes");
  const q = url.searchParams.get("q");
  const category = url.searchParams.get("category")?.trim().toLowerCase() || "";

  const rests = await sql`
    SELECT * FROM restaurants
    WHERE city ILIKE ${city}
    ORDER BY rating DESC
  `;

  const dishes = await sql`SELECT * FROM dishes`;
  const dishesByRest = new Map<string, any[]>();
  for (const d of dishes as any[]) {
    const arr = dishesByRest.get(d.restaurant_id) || [];
    arr.push(d);
    dishesByRest.set(d.restaurant_id, arr);
  }

  const results: any[] = [];
  for (const raw of rests as any[]) {
    if (
      cuisine &&
      !String(raw.cuisine).toLowerCase().includes(cuisine.toLowerCase())
    )
      continue;
    if (minRating && Number(raw.rating) < Number(minRating)) continue;
    if (
      q &&
      !`${raw.name} ${raw.cuisine} ${raw.description}`
        .toLowerCase()
        .includes(q.toLowerCase())
    )
      continue;

    const categoryTerms: Record<string, string[]> = {
      salad: ["salad", "chaat", "sprout", "koshimbir"],
      rolls: ["roll", "wrap", "frankie", "kathi"],
      desserts: ["dessert", "sweet", "gulab", "ice cream", "brownie", "pudding", "rasmalai", "halwa"],
      // The supplied demo dataset has no literal sandwich/cake entries;
      // show the closest available handheld or dessert menu matches instead.
      sandwich: ["sandwich", "toast", "club", "roll", "wrap", "frankie", "dosa"],
      cake: ["cake", "pastry", "cheesecake", "muffin", "dessert", "sweet", "brownie", "gulab", "rasmalai", "halwa"],
      "pure veg": ["veg", "vegetable", "paneer", "dal", "dosa", "idli", "thali"],
      // Noodle dishes are the closest available match in this dataset.
      pasta: ["pasta", "macaroni", "penne", "spaghetti", "noodle", "hakka", "chow mein"],
      noodles: ["noodle", "chow mein", "hakka", "ramen"]
    };
    const terms = categoryTerms[category] || [];
    const rDishes = (dishesByRest.get(raw.id) || []).filter((d) => {
      const check = dishAllowedForUser(d, user);
      if (!check.ok) return false;
      if (maxPrice && Number(d.price) > Number(maxPrice)) return false;
      if (category === "pure veg" && String(d.veg_type || "").toLowerCase() !== "veg") return false;
      if (terms.length && category !== "pure veg" && !terms.some((term) => String(d.name || "").toLowerCase().includes(term))) return false;
      return true;
    });
    if (!rDishes.length) continue;

    const minPrep = Math.min(...rDishes.map((d) => Number(d.prep_minutes)));
    const eta = computeEtaMinutes(
      minPrep,
      Number(raw.lat),
      Number(raw.lng),
      user.lat,
      user.lng
    );
    if (maxEta && eta > Number(maxEta)) continue;

    const safe = sanitizeRestaurant(raw);
    results.push({
      id: safe.id,
      name: safe.name,
      city: safe.city,
      cuisine: safe.cuisine,
      description: safe.description,
      had_injection: safe.had_injection,
      rating: Number(safe.rating),
      is_open: safe.is_open,
      open_hours: safe.open_hours,
      price_band: safe.price_band,
      eta_minutes: eta,
      matching_dishes: rDishes.length,
      cheapest_valid_price: Math.min(...rDishes.map((d) => Number(d.price))),
      preview_dishes: rDishes.slice(0, 3).map((d) => ({
        id: d.id, name: d.name, price: Number(d.price), rating: Number(d.rating || 0)
      })),
    });
  }

  // Some city-specific sample menus may not contain a literal match for a
  // selected mood (for example, Salad in the Bengaluru seed data). Keep the
  // section useful without mislabelling unrelated dishes as category matches.
  if (category && results.length === 0) {
    for (const raw of rests as any[]) {
      const available = (dishesByRest.get(raw.id) || []).filter((d) => {
        const check = dishAllowedForUser(d, user);
        if (!check.ok) return false;
        if (maxPrice && Number(d.price) > Number(maxPrice)) return false;
        return true;
      });
      if (!available.length) continue;
      const safe = sanitizeRestaurant(raw);
      const minPrep = Math.min(...available.map((d) => Number(d.prep_minutes)));
      results.push({
        id: safe.id, name: safe.name, city: safe.city, cuisine: safe.cuisine,
        description: safe.description, had_injection: safe.had_injection,
        rating: Number(safe.rating), is_open: safe.is_open, open_hours: safe.open_hours,
        price_band: safe.price_band,
        eta_minutes: computeEtaMinutes(minPrep, Number(raw.lat), Number(raw.lng), user.lat, user.lng),
        matching_dishes: available.length,
        cheapest_valid_price: Math.min(...available.map((d) => Number(d.price))),
        preview_dishes: available.slice(0, 3).map((d) => ({
          id: d.id, name: d.name, price: Number(d.price), rating: Number(d.rating || 0)
        })),
        category_fallback: true
      });
    }
  }

  results.sort((a, b) => a.eta_minutes - b.eta_minutes || b.rating - a.rating);
  return NextResponse.json({ count: results.length, restaurants: results });
}
