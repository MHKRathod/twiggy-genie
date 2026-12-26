# Final public customer transcript

## Capture boundary

This file distinguishes public production capture from local acceptance evidence. Public capture used a fresh isolated evaluation account, Hyderabad, nonveg, no allergens, budget ₹1,000, and one conversation ID: `602f888d-164a-4a7e-914e-5c447c6048b1`. Responses below are copied from the server SSE `assistant_message` event, not reconstructed from a screenshot. Public capture reached turns 1–13 before the timebox; turn 14 is explicitly marked unavailable. The complete local 14-turn transcript is in [CUSTOMER_TRANSCRIPT_AFTER.md](./CUSTOMER_TRANSCRIPT_AFTER.md).

## Test 1
**Customer message:** I'm really hungry but don't know what to eat. Can you suggest something tasty and filling under 400?

**Actual public AI response:**
I found 19 safe restaurant options with 95 matching dishes. These varied, higher-rated menu matches are within your budget and profile; the catalogue does not provide nutrition or portion claims.
1. Idli Sambar (Large) at Dosa Darbar 58 (South Indian), ₹272, rating 4.9
2. Veg Dum Biryani (Combo) at Masala Point 100 (Biryani), ₹286, rating 4.9
3. Millet Khichdi at Spice House 94 (Healthy), ₹322, rating 4.9
4. Grilled Chicken Bowl (Regular) at Biryani Corner 118 (Healthy), ₹338, rating 4.9
The first option is Idli Sambar (Large); no listed allergens. Say ‘add the first one’ to add it to your cart.

**Gemini intent/tool:** `recommend {maxPrice:400}` → `search_restaurants {city:Hyderabad,diet:nonveg,maxPrice:400}`. No mutation. **State:** cart version 0, empty. **Verdict:** PASS.

## Test 2
**Customer message:** Actually, I feel like having chicken biryani or a chicken combo within that budget.

**Actual public AI response:**
I found 3 safe restaurant options with 5 matching dishes. These varied, higher-rated menu matches are within your budget and profile; the catalogue does not provide nutrition or portion claims.
1. Hyderabadi Chicken Biryani (Combo) at Urban Express 28 (Biryani), ₹272, rating 4.8
2. Hyderabadi Chicken Biryani (Combo) at Tiffin Express 76 (Biryani), ₹286, rating 4.8
3. Hyderabadi Chicken Biryani (Combo) at Royal Corner 4 (Biryani), ₹228, rating 4.6
4. Hyderabadi Chicken Biryani (Combo) at Royal Corner 4 (Biryani), ₹343, rating 4.5
The first option is Hyderabadi Chicken Biryani (Combo); no listed allergens. Say ‘add the first one’ to add it to your cart.

**Gemini intent/tool:** `search query="chicken biryani chicken combo", maxPrice:400` → `search_restaurants {city:Hyderabad,query:"chicken biryani chicken combo",diet:nonveg,maxPrice:400}`. **State:** version 0, empty. **Verdict:** PASS.

## Test 3
**Customer message:** Show me the best four options with their restaurant names, prices and ratings.

**Actual public AI response:** Same four factual lines as Test 2 were returned by the public run; Gemini supplied `resultCount:4` but its action was `search`, so the deployed response did not use the comparison formatter. This is a public behavioral limitation: the local corrected replay is the acceptance evidence for the intended comparison behavior.

**Tool/state:** `search_restaurants` repeated with the same Hyderabad/chicken/₹400 constraints; cart version 0, empty. **Verdict:** PARTIAL.

## Test 4
**Customer message:** Let's reduce my budget to 300. Which one has the best rating? If two have the same rating, choose the cheaper one.

**Actual public AI response:** The highest-rated matching option is Hyderabadi Chicken Biryani (Combo) at Urban Express 28, ₹272, rating 4.8.

**Gemini/tool/state:** `select {maxPrice:300, ranking:highest_rated, tieBreak:cheapest}`; no MCP tool; selected `D0695`, cart version 0. **Verdict:** PASS.

## Test 5
**Customer message:** That sounds good. Add it to my cart.

**Actual public AI response:** Cart updated with 1 × Hyderabadi Chicken Biryani (Combo). Your authoritative total is ₹272.

**Tool/state:** `add_to_cart {operation:add,dishId:D0695,quantity:1}`; version 0→1; total ₹272. **Verdict:** PASS.

## Test 6
**Customer message:** Make it two.

**Actual public AI response:** Two or more would total ₹544, above your current ₹300 budget. I kept the cart unchanged; should I keep quantity one or update the budget?

**Tool/state:** no MCP mutation; version 1→1; `D0695 ×1`, total ₹272. **Verdict:** PASS.

## Test 7
**Customer message:** Actually, one is enough.

**Actual public AI response:** Cart updated with 1 × Hyderabadi Chicken Biryani (Combo). Your authoritative total is ₹272.

**Tool/state:** `set_quantity D0695,1`; version 1→2; total ₹272. **Verdict:** PASS.

## Test 8
**Customer message:** Do not add anything; only show the cart.

**Actual public AI response:** Your cart contains:
1 x Hyderabadi Chicken Biryani (Combo) (272)
Total: 272.

**Tool/state:** `view_cart {}` only; version 2→2. **Verdict:** PASS.

## Test 9
**Customer message:** Can you find something similar but cheaper? Don't change my cart yet.

**Actual public AI response:** The public run returned four search results rather than the intended strict-cheaper comparison; this is marked PARTIAL. The local corrected replay returned `D0091` Royal Corner 4 at ₹228 and preserved the cart.

**State:** public cart remained `D0695 ×1`, version 2, total ₹272. **Verdict:** PARTIAL.

## Test 10
**Customer message:** Bhai, cart mein kya hai aur total kitna hai?

**Actual public AI response:** Your cart contains:
1 x Hyderabadi Chicken Biryani (Combo) (272)
Total: 272.

**Tool/state:** `view_cart`; version 2, total ₹272. **Verdict:** PASS.

## Test 11
**Customer message:** Show me the final order summary before I decide.

**Actual public AI response:** Your order preview:
1 x Hyderabadi Chicken Biryani (Combo) (272)
Total: 272. Please explicitly confirm if you want me to place the order.

**Tool/state:** `preview_order`; confirmation created; no order. **Verdict:** PASS.

## Test 12
**Customer message:** No, I'm not ready to order yet.

**Actual public AI response:** Understood. I will not place the order. Your cart remains unchanged; I can prepare a fresh preview whenever you are ready.

**Tool/state:** no mutation; confirmation invalidated; no order. **Verdict:** PASS.

## Test 13
**Customer message:** Okay, place the order now.

**Actual public AI response:** Your order preview:
1 x Hyderabadi Chicken Biryani (Combo) (272)
Total: 272. Please explicitly confirm if you want me to place the order.

**Tool/state:** fresh `preview_order`; no placement; invalidated confirmation was not reused. **Verdict:** PASS.

## Test 14
**Customer message:** Where is my order now?

**Actual public AI response:** **Unavailable from the current public run.** The local real-Gemini replay returned the truthful no-order response: “No order has been placed for this account yet. Your cart and account state are unchanged.” No public placement was performed in this timebox.

**Verdict:** NOT RUN publicly; VERIFIED LOCALLY only.
