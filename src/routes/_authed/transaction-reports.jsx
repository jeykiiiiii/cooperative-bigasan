import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/routes/_authed/reports";

export const Route = createFileRoute("/_authed/transaction-reports")({
  component: ReportsPage,
});