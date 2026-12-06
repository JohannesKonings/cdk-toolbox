import { base, blockPackageJson } from "@jaykingson/vite-plus-base/bingo";

import { blockCdkApps } from "./blockCdkApps/blockCdkApps.ts";
import { blockCdkPreflight } from "./blockCdkPreflight/blockCdkPreflight.ts";

export {
  ACCOUNT_SETUP_DIRECTORY,
  blockCdkApps,
  CDK_APP_DIRECTORY,
} from "./blockCdkApps/blockCdkApps.ts";
export { blockCdkPreflight };

export function cdkToolbox() {
  return base.createPreset({
    about: {
      name: "cdk-toolbox",
    },
    // Package scope does not include the base preset, and extensions only apply
    // to blocks already in the preset. Package JSON has to travel with the block.
    blocks: [blockPackageJson, blockCdkPreflight, blockCdkApps],
  });
}
