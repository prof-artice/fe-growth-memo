import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function inlineSingleFile(): Plugin {
  return {
    name: "inline-single-file",
    apply: "build",
    writeBundle(options, bundle) {
      const dir = options.dir ?? "dist-standalone";
      const htmlName = Object.keys(bundle).find((name) => name.endsWith(".html"));
      if (!htmlName) return;
      const htmlPath = join(dir, htmlName);
      let html = readFileSync(htmlPath, "utf8");
      html = html.replace(/<link[^>]*rel="modulepreload"[^>]*>/g, "");
      for (const [name, item] of Object.entries(bundle)) {
        const file = name.split("/").pop() ?? name;
        if (item.type === "chunk") {
          const code = readFileSync(join(dir, name), "utf8").replace(/<\/script/gi, "<\\/script");
          html = html.replace(
            new RegExp(`<script[^>]*src="[^"]*${file}"[^>]*>\\s*</script>`),
            () => `<script>\n${code}\n</script>`,
          );
          unlinkSync(join(dir, name));
        } else if (name.endsWith(".css")) {
          const css = readFileSync(join(dir, name), "utf8");
          html = html.replace(new RegExp(`<link[^>]*href="[^"]*${file}"[^>]*>`), () => `<style>\n${css}\n</style>`);
          unlinkSync(join(dir, name));
        }
      }
      const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
      const app = scripts.find((script) => script.includes("createRoot"));
      if (app) {
        html = html.replace(app, "");
        html = html.replace("</body>", () => `${app}\n</body>`);
      }
      writeFileSync(join(process.cwd(), "public/fe-growth-offline.html"), html);
      unlinkSync(htmlPath);
    },
  };
}

export default defineConfig({
  plugins: [viteReact(), tailwindcss(), inlineSingleFile()],
  resolve: { alias: { "@": resolve(process.cwd(), "src") } },
  base: "./",
  publicDir: false,
  build: {
    outDir: "dist-standalone",
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 100000000,
    rollupOptions: {
      input: resolve(process.cwd(), "standalone.html"),
      output: { codeSplitting: false },
    },
  },
});
