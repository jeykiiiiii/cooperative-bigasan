import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/stock-management")({component:StockmanagementPage})
export function StockmanagementPage(){return <Records entity="RiceProduct" title="stock management" params={Route.useParams()}/>}
