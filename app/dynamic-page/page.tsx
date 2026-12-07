import BigTable from "../big-table";

// The same tree, rendered per request and streamed.
export const dynamic = "force-dynamic";

export default function DynamicPage() {
  return <BigTable title="Rendered per request" />;
}
