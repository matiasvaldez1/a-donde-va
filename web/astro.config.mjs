import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: process.env.SITIO ?? "https://matiasvaldez1.github.io",
  base: process.env.BASE ?? "/a-donde-va",
  trailingSlash: "always",
  integrations: [preact()],
});
