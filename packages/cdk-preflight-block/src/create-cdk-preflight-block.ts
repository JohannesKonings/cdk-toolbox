import { z } from "zod";

import { applyCdkPreflight } from "./apply-cdk-preflight.ts";

type BlockProps = {
  files?: unknown;
};

/**
 * Stratum block for a vite-plus-base Base.
 * Pass that base so the block shares its options. This package does not add Bingo CLI flags.
 */
export function createCdkPreflightBlock<Block>(base: {
  createBlock: (definition: never) => Block;
}): Block {
  // createBlock's overloads are tied to one Base's zod schemas. The cast keeps
  // this factory callable with vite-plus-base's base without copying that schema.
  return base.createBlock({
    about: {
      name: "CDK Preflight",
    },
    props: {
      files: z.any().optional(),
    },
    intake({ files }: { files: Record<string, unknown> }) {
      return { files };
    },
    produce({ props }: { props: BlockProps }) {
      const { files } = props;
      return applyCdkPreflight(
        files && typeof files === "object" && !Array.isArray(files)
          ? (files as Record<string, unknown>)
          : undefined,
      );
    },
  } as never);
}
