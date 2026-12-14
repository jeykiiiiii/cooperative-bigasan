import { createFileRoute } from "@tanstack/react-router";
import { DistributionPage } from "@/routes/_authed/distribution";

export const Route = createFileRoute("/_authed/rice-distribution")({
  component: DistributionPage,
});