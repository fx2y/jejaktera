import { DBOS } from "@dbos-inc/dbos-sdk";

export interface ParseResult {
  workflowId: string;
}

const parseDocumentWorkflowFn = async (docId: number, artifactId: number): Promise<ParseResult> => {
  const workflowId = DBOS.workflowID;
  if (!workflowId) {
    throw new Error("workflow id unavailable");
  }

  // Placeholder for CY3+
  await DBOS.sleep(100);

  return {
    workflowId,
  };
};

export const parseDocumentWorkflow = DBOS.registerWorkflow(parseDocumentWorkflowFn, {
  name: "parse_document_workflow",
});
