import { cdkToolbox } from "@jaykingson/cdk-toolbox/bingo-blocks";
import { defineApplicationConfig } from "@jaykingson/vite-plus-base";

export default defineApplicationConfig({
  bingo: {
    plugins: [cdkToolbox()],
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/.git/**", "cdk.out/**"],
  },
});
