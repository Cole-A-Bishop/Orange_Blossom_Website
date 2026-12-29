# Orange Blossom Website

This repository now includes a simple static website starter for launching and managing an RV business website.

## Files

- `index.html` - Main website content
- `styles.css` - Site styling

## How to manage the website

You can update the website by editing `index.html`:

- Change the business name, tagline, and contact details
- Update service descriptions and pricing text
- Replace the placeholder about section with your story
- Add your booking, quote request, or social links

## How to preview locally

From the repository root, run:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser.

## Quote form setup

The quote calculator uses Google Maps Platform Routes for one-way driving distance and the configured Formspree
endpoint for email delivery.

1. Create a Google Cloud project, enable billing, and enable the Maps JavaScript API and Routes API.
2. Create an API key. Restrict it to websites that use the quote form (for example, `https://obrvsolutions.com/*`)
   and restrict API access to the Maps JavaScript API and Routes API. Set usage quotas and billing alerts.
3. Add the restricted key as `googleMapsApiKey` in `quote-config.js`. This browser key is visible in the website,
   so do not use an unrestricted key.
4. Keep the Formspree endpoint in `quote-config.js` and confirm its notification recipient is
   `cole.a.bishop@obrvsolutions.com`.

Google's current global pricing gives Routes: Compute Routes Essentials 10,000 no-cost successful requests per
month, then $5 per 1,000 requests in the first paid tier. The calculator requests only route distance; enabling
other APIs or higher-priced route features can change the bill. See [Routes pricing](https://developers.google.com/maps/billing-and-pricing/pricing#routes-pricing)
and [API key security guidance](https://developers.google.com/maps/api-security-best-practices).

The estimate uses a $150 call-out fee, $75 per labor hour with a one-hour minimum, and $1 per one-way Google Maps
mile beyond the first 25 miles from the Fort Eustis Visitors Center.
The estimate adds tax to labor based on the selected service location: 0% for separately stated repair labor in
Virginia; 6% in Pennsylvania, plus 1% in Allegheny County or 2% in Philadelphia. The customer must select the
Pennsylvania county category. These are estimates for repair labor, not a determination of tax on parts, fees, or
other services; confirm the final tax treatment and keep the rates current. See
[Virginia Tax Bulletin 17-7](https://www.tax.virginia.gov/laws-rules-decisions/tax-bulletins/17-7),
[Pennsylvania taxable services regulations](https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/061/chapter31/s31.5.html),
and [Pennsylvania local sales tax guidance](https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/sales-use-and-hotel-occupancy-tax/local-sales-tax).
Customers can calculate an estimate without contact details. Quote requests include the selected RV component and
issue description and require a name, email address, and phone number for follow-up. RV type, make, model, and year
can also be provided with the request.
