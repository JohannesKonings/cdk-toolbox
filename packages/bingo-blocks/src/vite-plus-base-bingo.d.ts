/**
 * Types for `@jaykingson/vite-plus-base/bingo` until that subpath is exported.
 * Delete this file when the real export ships; a second declaration would
 * merge with the package and can conflict.
 */

declare module "@jaykingson/vite-plus-base/bingo" {
  interface VitePlusBaseBlockExtension {
    props: {
      properties?: {
        devDependencies?: Record<string, string>;
      };
    };
  }

  export function blockPackageJson(props: {
    properties?: {
      devDependencies?: Record<string, string>;
    };
  }): VitePlusBaseBlockExtension;

  export const base: {
    createBlock: <
      Definition extends { produce: () => { extensions: VitePlusBaseBlockExtension[] } },
    >(
      definition: Definition,
    ) => Definition;
  };
}
