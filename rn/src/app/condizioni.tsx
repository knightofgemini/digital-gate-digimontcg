import { LegalPage } from "../LegalPage";
import { tx } from "../i18n";
import { TERMS } from "../legal";

export default () => <LegalPage title={tx("Condizioni d'uso")} d={TERMS} />;
