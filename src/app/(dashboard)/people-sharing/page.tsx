import Link from "next/link";
import { ArrowRight, Users, Link2, ShieldCheck, House } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";

const sections = [
  { icon: Users, title: "Family & people", description: "A dedicated place for family members and people you choose to share MAX services with. Family management and invitations are not enabled here yet.", status: "Coming soon" },
  { icon: House, title: "MAX Home sharing", description: "Family and household features are managed through MAX Home as they become available.", href: "https://home.max-ai.name.ng", action: "Open MAX Home" },
  { icon: Link2, title: "Connected apps", description: "Review third-party services connected to your MAX Account and manage their access.", href: "/connected-apps", action: "Manage connected apps" },
  { icon: ShieldCheck, title: "Sharing & permissions", description: "Sharing controls will be surfaced here when MAX family-sharing permissions are ready.", status: "Coming soon" },
];

export default function PeopleSharingPage() {
  return <div className="space-y-6">
    <PageHeader title="People & sharing" description="Manage people, family access, and the services you share across MAX." />
    <div className="grid gap-4 md:grid-cols-2">
      {sections.map(({ icon: Icon, title, description, href, action, status }) => <Card key={title}><CardContent className="flex h-full flex-col gap-3 p-5">
        <span className="grid h-11 w-11 place-items-center rounded-full border border-glass-border bg-base"><Icon className="h-5 w-5 text-ink-muted"/></span>
        <h2 className="font-semibold text-ink">{title}</h2><p className="text-sm leading-6 text-ink-muted">{description}</p>
        {href ? <Link href={href} className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold text-ink hover:underline">{action}<ArrowRight className="h-4 w-4"/></Link> : <span className="mt-auto pt-2 text-xs text-ink-faint">{status}</span>}
      </CardContent></Card>)}
    </div>
  </div>;
}