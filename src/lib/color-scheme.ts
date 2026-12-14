import { createColorScheme, createLocalStorage } from "@ui-sdk/core";

/** Thème : système par défaut, clair ou sombre au choix (mémorisé dans le navigateur). */
export const colorScheme = createColorScheme({
  storage: createLocalStorage("soloq-color-scheme"),
  global: true,
});
