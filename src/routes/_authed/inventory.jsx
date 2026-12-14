import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/inventory")({component:InventoryPage})
export function InventoryPage(){return <Records entity="RiceProduct" title="inventory" params={Route.useParams()}/>}
