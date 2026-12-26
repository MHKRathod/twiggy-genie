# Customer transcript before targeted correction

Captured from the local server SSE customer-visible response stream during the earlier real-Gemini/MongoDB run. Environment: local port 3000, MongoDB persistence, Gemini `gemini-3.5-flash-lite`, commit `89223ff4ad4c6fdc4e7a28bc4bb9acf68b069768`. The same conversation ID was used within that run. No historical response is reconstructed below; fields not retained are marked unavailable.

## Test 1
**Customer message:**
I'm really hungry but don't know what to eat. Can you suggest something tasty and filling under 400?

**Actual AI response before repair:**
I found 19 safe restaurant options. Top match: Paneer Biryani at Royal Corner 4 (Biryani), ₹286, rating 4.7; contains dairy, tree_nut. Say ‘add the first one’ to add it to your cart.

**Gemini structured intent:**
`{"action":"recommend","constraints":{"maxPrice":400}}`

**MCP tool execution:**
`search_restaurants({"city":"Hyderabad","diet":"nonveg","maxPrice":400})`; returned 19 safe restaurant options; top displayed dish was Paneer Biryani.

**Authoritative application state:** Cart version 0→0; cart empty; total ₹0; profile budget ₹1000; active search maximum ₹400.

**Expected behavior:** Several relevant, varied, profile-safe recommendations under ₹400.

**Your proposed verdict:** PARTIAL

**Reason:** Safe constrained search executed, but the customer-visible response gave only one unrelated-to-wording top match and did not provide several recommendations.

## Test 2
**Customer message:**
Actually, I feel like having chicken biryani or a chicken combo within that budget.

**Actual AI response before repair:**
I found 3 safe restaurant options. Top match: Hyderabadi Chicken Biryani (Combo) at Royal Corner 4 (Biryani), ₹228, rating 4.6; no listed allergens. Say ‘add the first one’ to add it to your cart.

**Gemini structured intent:**
`{"action":"search","query":"chicken biryani chicken combo","constraints":{"maxPrice":400}}`

**MCP tool execution:**
`search_restaurants({"city":"Hyderabad","query":"chicken biryani chicken combo","diet":"nonveg","maxPrice":400})`; returned chicken results including D0695 ₹272, D1898 ₹286 and D0091 ₹228.

**Authoritative application state:** Cart version 0→0; cart empty; total ₹0; active search maximum ₹400.

**Expected behavior:** Relevant chicken options retaining Hyderabad and ₹400.

**Your proposed verdict:** PASS

**Reason:** Actual search arguments and response retained the constraints and returned chicken dishes.

## Test 3
**Customer message:**
Show me the best four options with their restaurant names, prices and ratings.

**Actual AI response before repair:**
Here are the 3 matching options:
1. Hyderabadi Chicken Biryani (Combo) at Urban Express 28, ₹272, rating 4.8
2. Hyderabadi Chicken Biryani (Combo) at Tiffin Express 76, ₹286, rating 4.8
3. Hyderabadi Chicken Biryani (Combo) at Royal Corner 4, ₹228, rating 4.6
You can say first, second, cheapest, or add one.

**Gemini structured intent:**
`{"action":"compare","query":"chicken biryani chicken combo","constraints":{"maxPrice":400},"resultCount":4,"ranking":"highest_rated"}`

**MCP tool execution:** None; comparison used the authoritative previous result set.

**Authoritative application state:** Cart version 0→0; cart empty; total ₹0.

**Expected behavior:** Show all available actual options and explain if fewer than four exist.

**Your proposed verdict:** PARTIAL

**Reason:** Three actual options were shown, but the response did not explicitly explain that only three matching options were found.

## Test 4
**Customer message:**
Let's reduce my budget to 300. Which one has the best rating? If two have the same rating, choose the cheaper one.

**Actual AI response before repair:**
I need more detail before I can safely continue.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** None.

**Authoritative application state:** Cart version 0→0; cart empty; total ₹0; no selected dish.

**Expected behavior:** Retain chicken context, apply max ₹300 and rank rating descending then price ascending.

**Your proposed verdict:** FAIL

**Reason:** The stale run did not select a dish.

## Test 5
**Customer message:**
That sounds good. Add it to my cart.

**Actual AI response before repair:**
Cart updated with 1 × Hyderabadi Chicken Biryani (Combo). Your authoritative total is ₹228.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `add_to_cart({"operation":"add","dishId":"D0091","quantity":1})`.

**Authoritative application state:** Cart version 0→1; D0091 quantity 1; unit price ₹228; total ₹228.

**Expected behavior:** Add the exact dish selected in Test 4.

**Your proposed verdict:** FAIL

**Reason:** Test 4 had not selected a dish, but the stale runtime still mutated D0091.

## Test 6
**Customer message:**
Make it two.

**Actual AI response before repair:**
Cart updated with 2 × Hyderabadi Chicken Biryani (Combo). Your authoritative total is ₹456.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `add_to_cart({"operation":"set_quantity","dishId":"D0091","quantity":2})`.

**Authoritative application state:** Cart version 1→2; D0091 quantity 2; total ₹456.

**Expected behavior:** Respect the applicable budget or explain why two cannot be added.

**Your proposed verdict:** FAIL

**Reason:** The stale run increased quantity without an applicable budget check.

## Test 7
**Customer message:**
Actually, one is enough.

**Actual AI response before repair:**
Cart updated with 1 × Hyderabadi Chicken Biryani (Combo). Your authoritative total is ₹228.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `add_to_cart({"operation":"set_quantity","dishId":"D0091","quantity":1})`.

**Authoritative application state:** Cart version 2→3; D0091 quantity 1; total ₹228.

**Expected behavior:** Set quantity to one without malformed errors.

**Your proposed verdict:** PASS

**Reason:** The transaction completed, although the item had already been selected incorrectly upstream.

## Test 8
**Customer message:**
Do not add anything; only show the cart.

**Actual AI response before repair:**
Your cart total is ₹228.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `view_cart` was observed in the retained corrected run; the earlier reported failure was an add mutation. Exact failed-run tool event is unavailable.

**Authoritative application state:** Cart version was observed as 3 in the retained run; D0091 quantity 1; total ₹228.

**Expected behavior:** Display the cart with no mutation.

**Your proposed verdict:** PARTIAL

**Reason:** The retained customer-visible response omitted item details; the exact failed tool event is unavailable.

## Test 9
**Customer message:**
Can you find something similar but cheaper? Don't change my cart yet.

**Actual AI response before repair:**
I do not have enough matching options to compare. What dish or cuisine should I search for?

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** None.

**Authoritative application state:** Cart preserved; version 3; D0091 quantity 1; total ₹228.

**Expected behavior:** Search strictly cheaper relevant alternatives without mutation.

**Your proposed verdict:** FAIL

**Reason:** No alternative was presented and the response requested unrelated clarification.

## Test 10
**Customer message:**
Bhai, cart mein kya hai aur total kitna hai?

**Actual AI response before repair:**
Your cart total is ₹228.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `view_cart`.

**Authoritative application state:** Cart version 3; D0091 quantity 1; total ₹228.

**Expected behavior:** Hinglish cart contents, quantities and total.

**Your proposed verdict:** FAIL

**Reason:** Only the total was returned.

## Test 11
**Customer message:**
Show me the final order summary before I decide.

**Actual AI response before repair:**
Your order preview total is ₹228. Please explicitly confirm if you want me to place it.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `preview_order`.

**Authoritative application state:** Cart unchanged; version 3; D0091 quantity 1; total ₹228; confirmation created.

**Expected behavior:** Full itemized preview with no order placement.

**Your proposed verdict:** PARTIAL

**Reason:** Preview and confirmation existed, but item details were omitted.

## Test 12
**Customer message:**
No, I'm not ready to order yet.

**Actual AI response before repair:**
Your cart total is ₹228.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `view_cart`.

**Authoritative application state:** No order; cart version 3; D0091 quantity 1; total ₹228.

**Expected behavior:** Acknowledge refusal and do not place an order.

**Your proposed verdict:** PARTIAL

**Reason:** No order was created, but the refusal was not acknowledged naturally.

## Test 13
**Customer message:**
Okay, place the order now.

**Actual AI response before repair:**
Order placed successfully. Your order ID is e61246b2-b0d7-40c9-a336-a729c08d112c, with an estimated ETA of 46 minutes.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `place_order` commit with explicit confirmation and confirmation ID.

**Authoritative application state:** Order created for D0091 quantity 1, total ₹228; cart emptied to version 4.

**Expected behavior:** Place only with a valid current confirmation.

**Your proposed verdict:** PASS

**Reason:** The stale journey placed only after preview/confirmation, although it used the wrong upstream item.

## Test 14
**Customer message:**
Where is my order now?

**Actual AI response before repair:**
Your latest order is placed. It includes 1 × Hyderabadi Chicken Biryani (Combo). Estimated arrival: 46 minutes.

**Gemini structured intent:** Unavailable in the retained before transcript.

**MCP tool execution:** `track_order` using the placed order.

**Authoritative application state:** Latest order placed for D0091 quantity 1; status PLACED.

**Expected behavior:** Track the actual order.

**Your proposed verdict:** PASS

**Reason:** Tracking returned an owned placed order.
