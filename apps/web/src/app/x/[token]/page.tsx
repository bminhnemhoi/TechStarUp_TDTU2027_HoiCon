import { SharedAlertScreen } from "@/components/sp/app/shared-alert";

export default async function Page({ params }: PageProps<"/x/[token]">) {
  return <SharedAlertScreen token={(await params).token} />;
}
