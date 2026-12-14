import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/passbook")({component:PassbookPage})
export function PassbookPage(){return <Records entity="Passbook" title="passbook" params={Route.useParams()}/>}
