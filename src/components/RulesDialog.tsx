import { IconBook } from "./icons";

/** Règles en ui-dialog (accueil). */
export function RulesDialog({ rules }: { rules: string }) {
  return (
    <ui-dialog>
      <ui-dialog-trigger>
        <button type="button" className="btn">
          <IconBook /> Règles
        </button>
      </ui-dialog-trigger>
      <ui-dialog-backdrop hidden />
      <ui-dialog-content hidden className="sheet">
        <div className="sheet-head">
          <ui-dialog-title>Règles du challenge</ui-dialog-title>
          <ui-dialog-close>
            <button type="button" className="btn btn-icon close-x" aria-label="Fermer" />
          </ui-dialog-close>
        </div>
        <ui-dialog-description className="prose">{rules}</ui-dialog-description>
      </ui-dialog-content>
    </ui-dialog>
  );
}
