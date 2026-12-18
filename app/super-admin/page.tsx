import Link from "next/link";
import CampusControlV2 from "@/components/super-admin/CampusControlV2";
export default function Page() {
 return <div className="space-y-5"><div className="flex justify-end"><Link href="/super-admin/operations" className="rounded-lg border border-grey-30 bg-white px-4 py-2 text-sm font-semibold">Platform operations</Link></div><CampusControlV2 section="overview" /></div>;
}
export const dynamic = "force-dynamic";
