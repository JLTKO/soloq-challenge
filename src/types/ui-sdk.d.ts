import "react";

/* Les web components UI SDK (ui-*) sont des balises HTML : on les autorise dans le JSX. */
type UiProps = React.HTMLAttributes<HTMLElement> & {
  ref?: React.Ref<HTMLElement>;
  [attr: string]: unknown;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      [tag: `ui-${string}`]: UiProps;
    }
  }
}
