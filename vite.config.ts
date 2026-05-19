import { defineConfig } from "vite";
import { resolve } from "path";
import { viteStaticCopy } from "vite-plugin-static-copy";

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "esnext",
    cssCodeSplit: false,
    lib: {
      entry: resolve(__dirname, "src/content/index.ts"),
      name: "openjson",
      formats: ["iife"],
      fileName: () => "content.js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        // Inline CSS into the JS bundle for content scripts
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith('.css')) return 'content-styles.css';
          return assetInfo.name ?? 'asset';
        },
      },
    },
  },
  plugins: [
    viteStaticCopy({
      targets: [
        { src: "public/*", dest: "." },
        { src: "public/icons", dest: "." },
      ],
    }),
    // Plugin to inject CSS into IIFE bundle
    {
      name: 'inject-css',
      apply: 'build',
      enforce: 'post',
      generateBundle(opts, bundle) {
        const cssFile = Object.keys(bundle).find(k => k.endsWith('.css'));
        const jsFile = Object.keys(bundle).find(k => k === 'content.js');
        if (cssFile && jsFile) {
          const css = (bundle[cssFile] as { source: string }).source;
          const escaped = css.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
          const injection = `(function(){const s=document.createElement('style');s.textContent=\`${escaped}\`;(document.head||document.documentElement).appendChild(s);})();\n`;
          const chunk = bundle[jsFile] as { code: string };
          chunk.code = injection + chunk.code;
          delete bundle[cssFile];
        }
      },
    } as import('vite').Plugin,
  ],
});
