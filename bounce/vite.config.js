import { resolve } from "path";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import ConditionalCompile from "vite-plugin-conditional-compiler";

export default defineConfig({
  build: {
    lib: {
      // Could also be a dictionary or array of multiple entry points
      entry: resolve(__dirname, "src/index.ts"),
      name: "bounce",
      fileName: "bounce",
      formats: ["es"],
    },
    minify: false,
    rollupOptions: {
      external: ['monomorph'],
      treeshake: {
        propertyReadSideEffects: false,
        unknownGlobalSideEffects: false,
      },
    },
    outDir: "build",
  },
  plugins: [
    ConditionalCompile(),
    dts({
      entryRoot: "src",
      rollupTypes: true,
      // rollupOptions: {
      //   showVerboseMessages: true,
      //   showDiagnostics: true,
      // },
    }),
    {
      name: 'remove require() calls',
      apply: 'build',
      generateBundle(options, bundle) {
        for (const [fileName, chunkInfo] of Object.entries(bundle)) {
          if (chunkInfo.type === 'chunk') {
            let code = chunkInfo.code;
            // Simple regex to remove require() calls
            code = code.replace(/require\((['"`])(.*?)\1\)\.?/g, '');
            chunkInfo.code = code;
          }
        }
      }
    },
  ],
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["build/**/*"],
  },
});
