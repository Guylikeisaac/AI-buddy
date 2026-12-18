/** The demo (refresh starts over, playground) runs in development, and on a shared demo site with DEMO_SITE=1. Never set that on the real site. */
export const isDemoSite = () => process.env.DEMO_SITE === "1";
export const isDemo = () => process.env.NODE_ENV !== "production" || isDemoSite();
