import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Ces paquets tournent côté serveur uniquement et embarquent du WASM ou des
  // fichiers de données : on laisse Node les charger tels quels.
  serverExternalPackages: ["@electric-sql/pglite", "@electric-sql/pglite-pgvector", "pg", "pdfkit", "exceljs", "unpdf", "mammoth", "docx", "jszip"],
  outputFileTracingIncludes: {
    "/*": ["./drizzle/**/*", "./demo/files/**/*", "./demo/cache/**/*", "./demo/inbox/**/*", "./demo/emails/**/*", "./materials/**/*", "./src/styles/tokens.css", "./config/**/*", "./prompts/**/*", "./node_modules/pdfkit/js/data/**/*", "./node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf", "./node_modules/geist/dist/fonts/geist-sans/Geist-Medium.ttf", "./node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf", "./node_modules/@electric-sql/pglite/dist/**/*", "./node_modules/@electric-sql/pglite-pgvector/dist/**/*"],
  },
  experimental: { serverActions: { bodySizeLimit: "40mb" } },
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
};

export default nextConfig;
