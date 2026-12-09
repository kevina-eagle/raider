import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Calculator, decodeShare } from "@/components/calculator";

export const Route = createFileRoute("/$share")({
  component: SharePage,
});

function SharePage() {
  const { share } = Route.useParams();
  const shared = useMemo(() => decodeShare(share), [share]);
  return <Calculator shared={shared} />;
}
