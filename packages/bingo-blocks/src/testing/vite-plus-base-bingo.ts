/**
 * Stand-in for `@jaykingson/vite-plus-base/bingo`.
 *
 * Published 0.0.11 does not export that subpath yet. The vite-plus-base PR
 * adds `base` and `blockPackageJson` there. Tests alias the import here so
 * this package can be written against that contract before the export exists.
 * `blockPackageJson` returns the props it was called with; the real block
 * merges those props into package.json and keeps an existing specifier.
 */

export interface BlockPackageJsonProps {
  properties?: {
    devDependencies?: Record<string, string>;
  };
}

export interface BlockExtension {
  props: BlockPackageJsonProps;
}

export function blockPackageJson(props: BlockPackageJsonProps): BlockExtension {
  return { props };
}

interface BlockDefinition {
  about: { name: string };
  produce: () => { extensions: BlockExtension[] };
}

export const base = {
  createBlock<Definition extends BlockDefinition>(definition: Definition): Definition {
    return definition;
  },
};
