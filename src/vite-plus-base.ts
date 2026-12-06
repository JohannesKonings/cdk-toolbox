import { definePlugin } from "@jaykingson/vite-plus-base";

import {
  ACCOUNT_SETUP_DIRECTORY,
  blockCdkApps,
  blockCdkPreflight,
  CDK_APP_DIRECTORY,
  cdkToolbox,
  DEFAULT_CDK_OWNER,
} from "./bingo-blocks/index.ts";

const cdkToolboxPlugin = definePlugin({
  apiVersion: 1,
  id: "cdk-toolbox",
  description: "CDK app and account-setup packages for a vite-plus-base repository.",
  directories: [CDK_APP_DIRECTORY, ACCOUNT_SETUP_DIRECTORY],
  options: {
    owner: {
      type: "string",
      message: "GitHub repository owner for the account setup app",
      default: DEFAULT_CDK_OWNER,
    },
  },
  blocks: [blockCdkPreflight, blockCdkApps],
  preset(options) {
    return cdkToolbox({ owner: options.owner });
  },
});

export default cdkToolboxPlugin;
