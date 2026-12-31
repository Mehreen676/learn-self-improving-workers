import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

// Better Auth imports Zod both as "zod" and as "zod/v4". This alias keeps a single Zod copy in the
// bundle. It is the Vite form of the Wrangler `alias` field that cf migrate could not carry over.
export default defineConfig({
  plugins: [cloudflare()],
  resolve: {
    alias: {
      "zod/v4": "zod",
    },
  },
});
