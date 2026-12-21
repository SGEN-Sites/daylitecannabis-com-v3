# Daylite Cannabis website: redesign preview, version 2

A rebuilt website for Daylite Cannabis, 1136 Route 73, Mount Laurel, NJ 08054.

This is a **preview build**. Every page carries `noindex` and `robots.txt` asks crawlers to stay out, so it can't
compete with www.daylitecannabis.com in search before launch.

Version 2 lives in its own repository so the two can be compared. Version 1 is unchanged.

## New in version 2

- **Daylite, everywhere.** The tagline now reads "Into the Daylite" on every page that used "daylight".
- **Communities we serve.** All 16 town pages are in the Visit menu, the phone menu and the Visit page, grouped by
  county. Philadelphia Airport (PHL) has a new page with directions, what to bring and the rules for visitors.
- **Price match guarantee.** Called out on the home page and the Deals page with the same terms as the live menu's
  banner: within 5 miles, some exclusions apply, see store for details.
- **New store hours.** Monday to Saturday 8 AM to 10 PM, Sunday 8 AM to 9 PM, on every page, in the live open/closed
  status and in the search engine data.
- **Shop without leaving the site.** The Shop page shows the live menu itself: today's products and prices, aisle tabs, a
  product search and the working cart. Every Shop button, category and product card opens it at the right place.
- **Site search.** One box on every page finds products, pages, towns, guides and answers. It forgives small typing slips.
- **A short opening.** The sun rises into the logo, then the home page opens. It plays once per visit, any key, click or
  scroll skips it, and it stays off for people who ask their device for less motion.
- **The neighbors.** The comparison with the shop next door no longer says the two share a parking lot, and it now covers
  Sage Dispensary, the newest neighbor on Route 73. On phones the comparison tables stack, so every column can be read.
- **State lines.** The Philadelphia and airport pages say that what you buy has to stay in New Jersey.
- **Spots for new photos.** Seven placeholders on the Visit and Our Team pages mark where the shop's new exterior and team
  photos will go. They are toned crops of photos already on the site, and the launch build leaves out any that are empty.

## What's in it

- **107 pages.** Home, Shop (all 10 aisles), Deals, the Daylite Savings Club, Order Ahead, Our Story, About, Our Team,
  Visit, Plan Your Trip, the first-time guide, FAQs, Contact, the whole blog with its categories, the 16 town pages,
  and a "Learn about" page for each product type.
- **Same addresses.** Every page with content keeps its URL (`/about-us/`, `/our-team/`, `/blog/`,
  `/cannabis-dispensary-faqs/`, `/dispensary-loyalty-program/`, `/contact/`, every `/dispensary-near-.../` page).
  Retired addresses redirect to the closest page.
- **Ordering still runs on the live menu.** The Shop page shows www.daylitecannabis.com/menu inside the site, so products,
  prices, the cart and checkout are the store's own. A link to open the menu on its own page is always there.
- **Today's hours, everywhere.** The open/closed status, the hours arc and the sticky Call, Directions and Shop bar
  run on Mount Laurel time.
- **21+ age gate** and the full New Jersey CRC warning on every page.
- **No framework.** Plain HTML, one stylesheet, one script, self-hosted fonts and images.

## Where the facts come from

Copy, prices, hours, reviews and photos come from the current site, the live menu (prices dated on the page),
and the business's own photography. Visitor rules come from the New Jersey Cannabis Regulatory Commission. Brand names
and logos belong to their owners and appear because their products are sold at Daylite Cannabis.

## Before launch

The launch build removes `noindex`, opens `robots.txt` with a sitemap line, and serves from the domain root.
