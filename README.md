# Twiggy Genie – restaurant, chat and order tracking polish

This is a targeted patch for your existing Twiggy Genie project. It does NOT replace the project, database, authentication, Vercel configuration, or Git repository.

## Changes

1. Restaurant discovery now has independent category filtering for Salad, Rolls, Desserts, Sandwich, Cake, Pure Veg, Pasta and Noodles.
2. Restaurant cards show food photography, rating, cuisine, ETA, starting price and sample dish previews.
3. Each restaurant has a **View full menu & photos** expander. It loads that restaurant's real menu from Twiggy's existing `/api/restaurants/[id]/menu` endpoint and shows dish names/prices with food thumbnails. "Ask Genie" on a dish sends the request to the existing assistant/cart flow.
4. Tool-call debug events (for example `search_restaurants`, `get_menu`, `add_to_cart`) are no longer shown to customers. The tools still run behind the scenes.
5. Chat header and order tracking card have a more polished, service-oriented presentation.
6. Cancellation now uses a single conditional database update for orders in `PLACED` or `ACCEPTED`, rather than advancing the simulator before checking cancellation eligibility. This prevents the cancellation handler itself from moving the order forward first.
7. The default demo order simulator stage duration is now 120 seconds, giving users a practical cancellation window. An explicit `ORDER_SIM_STAGE_SECONDS` environment variable still overrides this default.

## Install safely

1. Stop both local dev servers with `Ctrl + C`.
2. Make a backup copy of your whole `twiggy-genie-India-ai` folder.
3. Extract this ZIP to a temporary folder.
4. Copy the `frontend` and `backend` folders from the extracted patch into your existing project root.
5. Choose **Replace** for the five matching files only. Do not replace `.env`, `.git`, `frontend/vercel.json`, package files, or the rest of the backend.
6. In one terminal:
   ```powershell
   cd C:\Users\gaura\Desktop\twiggy-genie-India-ai\backend
   npm run build
   ```
7. In another terminal:
   ```powershell
   cd C:\Users\gaura\Desktop\twiggy-genie-India-ai\frontend
   npm run build
   ```
8. Start backend and frontend in separate terminals with `npm run dev`.
9. Test each category, open a restaurant's full menu, try asking Genie to add a dish, place a test order, then cancel while its status is `PLACED` or `ACCEPTED`.

## Important notes

- The dish thumbnails use the existing bundled food photo library as representative imagery. The current dish database does not contain a verified image URL per dish, so these are not guaranteed to be photographs of the exact named dish. The menu names and prices are from Twiggy's real menu API.
- Sandwich, Cake and Pasta do not have literal matching dish names in the current sample dataset. Their category filters use the closest available menu groups (handheld dishes, desserts, and noodles respectively) so the category sections remain populated. Pure Veg uses the actual `veg_type` field.
- I ran TypeScript/JSX transpilation syntax checks on all four changed TypeScript files: they passed. A full dependency-backed frontend/backend build and live database/browser test have NOT been run in this environment. Run the build commands above before deploying.
- If Vercel has `ORDER_SIM_STAGE_SECONDS` configured to a very small value, that explicit setting overrides the new 120-second default. Check its value in Vercel project environment settings; do not paste secrets here.
- Do not deploy until both builds and the local manual test pass. Keep the existing Vercel projects, domains, GitHub repository, and `frontend/vercel.json` unchanged.
