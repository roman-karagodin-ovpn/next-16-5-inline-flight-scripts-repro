import BigTable from "../big-table";

// No dynamic APIs: this route is prerendered at build time.
export default function StaticPage() {
  return <BigTable title="Prerendered at build time" />;
}
