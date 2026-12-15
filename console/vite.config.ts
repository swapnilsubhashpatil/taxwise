import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8780",
        // Vite picks the next free port when 5173 is taken; present the API's own origin so its same-site check passes.
        configure: (proxy) => proxy.on("proxyReq", (req) => req.setHeader("origin", "http://127.0.0.1:8780")),
      },
    },
    fs: { allow: [".."] },
  },
});
