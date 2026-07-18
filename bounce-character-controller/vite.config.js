import { resolve } from "path";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
// import ConditionalCompile from "vite-plugin-conditional-compiler";

export default defineConfig({
  build: {
    lib: {
      // Could also be a dictionary or array of multiple entry points
      entry: resolve(__dirname, "src/index.ts"),
      name: "bounce-character-controller",
      fileName: "bounce-character-controller",
      formats: ["es"],
    },
    minify: false,
    rollupOptions: {
      external: ['monomorph', '@perplexdotgg/bounce'],
      treeshake: {
        propertyReadSideEffects: false,
        tryCatchDeoptimization: false,
        unknownGlobalSideEffects: false,
      },
    },
    outDir: "build",
  },
  plugins: [
    // ConditionalCompile(),
    dts({
      entryRoot: "src",
      rollupTypes: true,
      // rollupOptions: {
      //   showVerboseMessages: true,
      //   showDiagnostics: true,
      // },
    }),
  ],
});
