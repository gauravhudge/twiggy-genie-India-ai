
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env");
}

const supabase = createClient(supabaseUrl, supabaseKey);

const datasetPath = path.resolve(process.cwd(), "../dataset");

const restaurants = JSON.parse(
  fs.readFileSync(path.join(datasetPath, "restaurants.json"), "utf8")
);

const dishes = JSON.parse(
  fs.readFileSync(path.join(datasetPath, "dishes.json"), "utf8")
);

async function importInBatches(table: string, rows: any[], conflictColumn: string) {
  const batchSize = 500;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);

    const { error } = await supabase
      .from(table)
      .upsert(batch, { onConflict: conflictColumn });

    if (error) {
      throw new Error(`Import failed for ${table}: ${error.message}`);
    }

    console.log(`${table}: imported ${Math.min(i + batch.length, rows.length)} / ${rows.length}`);
  }
}

async function main() {
  console.log("Starting Twiggy Genie dataset import...");

  const restaurantRows = restaurants.map((r: any) => ({
    restaurant_id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    rating: r.rating,
    is_open: r.is_open,
    prep_time_minutes: 30,
    description: r.description,
    raw_data: r
  }));

  const dishRows = dishes.map((d: any) => ({
    dish_id: d.id,
    restaurant_id: d.restaurant_id,
    name: d.name,
    price: d.price,
    veg_type: d.veg_type,
    is_jain_friendly: d.jain_friendly,
    allergens: d.allergens || [],
    description: null,
    raw_data: d
  }));

  await importInBatches("restaurants", restaurantRows, "restaurant_id");
  await importInBatches("dishes", dishRows, "dish_id");

  console.log("Dataset import completed successfully!");
  console.log(`Restaurants processed: ${restaurantRows.length}`);
  console.log(`Dishes processed: ${dishRows.length}`);
}

main().catch((error) => {
  console.error("Dataset import error:", error.message);
  process.exit(1);
});
