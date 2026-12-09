import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Calculator } from "@/components/calculator";
import { decodeShare } from "@/lib/share";

export const Route = createFileRoute("/$share")({
  component: SharePage,
});

function SharePage() {
  const { share } = Route.useParams();
  const shared = useMemo(() => decodeShare(share), [share]);
  return <Calculator shared={shared} />;
}
