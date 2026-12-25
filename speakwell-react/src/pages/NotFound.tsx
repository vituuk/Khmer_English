import { Link } from "react-router-dom";
import { Empty } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export const NotFound = () => <Empty title={t("We can't find that page")} action={<Button asChild><Link to="/">{t("Go home")}</Link></Button>}>{t("The link may be old, or the lesson may have moved.")}</Empty>;
