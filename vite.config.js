import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  base: "/Farm_Work/",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(".") } },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("@supabase/supabase-js")) return "supabase";
        },
      },
    },
  },
});
