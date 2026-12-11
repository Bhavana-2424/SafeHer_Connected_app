# Booking safety preview and landmark checks

The official connected app is still served from `/app/`. In **Book a ride**, select two locations to compare Shortest, Balanced and Lower Estimated Risk. Select **Preview route safety** to open the full Module B explorer in the booking page, or **View Route** on a card to highlight it on the interactive map. The sidebar **Check Safety** page still works separately. Comparing a route does not submit or modify a ride, change the fare, or select the route the driver will use. ETA is an illustration at an assumed speed, not a live traffic estimate. Historical reported-incident indicators are not probabilities of harm or guarantees of safety.

| Landmark | Latitude | Longitude |
|---|---:|---:|
| Central Bengaluru (study centre) | 12.971600 | 77.594600 |
| Cubbon Park | 12.976300 | 77.592900 |
| MG Road Metro Station | 12.975600 | 77.606800 |
| Vidhana Soudha | 12.979100 | 77.591300 |
| Kanteerava Stadium | 12.970200 | 77.593300 |
| Garuda Mall | 12.970500 | 77.609900 |
| UB City | 12.971600 | 77.595100 |
| Commercial Street | 12.983600 | 77.608200 |
| Visvesvaraya Museum | 12.975100 | 77.596000 |
| Shivajinagar Bus Station | 12.983409 | 77.603104 |
| Shantinagara TTMC | 12.954469 | 77.592434 |

The 3 km limit applies to each endpoint's straight-line distance from the study centre. A trip along mapped roads may be longer. **Shivajinagar → Shantinagar** uses the bus station and TTMC in the table. For a demo with distinct paths, try **Garuda Mall → Commercial Street**. Shortest and Balanced show optional Economy and Comfort suggestions, respectively, not restrictions or pricing promises.

Both the connected preview and backend graph were checked for all 110 ordered pairs of distinct listed landmarks. **108 returned all three route modes.** Central Bengaluru and UB City are distinct inputs but snap to the same road graph node. The existing routing engine rejects that pair in both directions. Use either landmark with another endpoint, or choose a different nearby mapped point. Three route modes do not guarantee three distinct paths.

The companion standalone file `frontend/SafeHer-phone-demo-route-tier-suggestions.html` is for offline demonstration only. The earlier demos are unchanged. Local startup and the real ride walkthrough are in [CONNECTED-SAFEHER.md](CONNECTED-SAFEHER.md).
