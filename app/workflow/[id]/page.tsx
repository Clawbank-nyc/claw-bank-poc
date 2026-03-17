"use client";

import { useParams } from "next/navigation";
import WorkflowEditor from "@/components/WorkflowEditor";

export default function WorkflowEditPage() {
  const params = useParams();
  const id = typeof params?.id === "string" ? params.id : undefined;
  return <WorkflowEditor workflowId={id} />;
}
