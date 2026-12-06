import { definePlugin } from "@jaykingson/vite-plus-base";

import {
  ACCOUNT_SETUP_DIRECTORY,
  blockCdkApps,
  blockCdkPreflight,
  CDK_APP_DIRECTORY,
  cdkToolbox,
} from "./bingo-blocks/index.ts";

const cdkToolboxPlugin = definePlugin({
  apiVersion: 1,
  id: "cdk-toolbox",
  description: "CDK app and account-setup packages for a vite-plus-base repository.",
  directories: [CDK_APP_DIRECTORY, ACCOUNT_SETUP_DIRECTORY],
  blocks: [blockCdkPreflight, blockCdkApps],
  preset() {
    return cdkToolbox();
  },
});

export default cdkToolboxPlugin;
