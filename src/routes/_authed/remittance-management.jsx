import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/remittance-management")({component:RemittancemanagementPage})
export function RemittancemanagementPage(){return <Records entity="Remittance" title="remittance management" params={Route.useParams()}/>}
