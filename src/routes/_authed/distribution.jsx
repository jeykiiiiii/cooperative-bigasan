import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/distribution")({component:DistributionPage})
export function DistributionPage(){return <Records entity="RiceDistribution" title="distribution" params={Route.useParams()}/>}
