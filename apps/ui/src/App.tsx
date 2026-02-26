import React, { useState, useEffect, useCallback } from "react";
import type { FC } from "react";
import ReactFlow, { Background, Controls, MiniMap, useNodesState, useEdgesState } from "reactflow";
import type { Edge, Node, NodeMouseHandler, ReactFlowProps } from "reactflow";
import type { ArtifactRes, ReceiptsRes, StepsRes, TimelineRes } from "@jejaktera/shared";
import "reactflow/dist/style.css";

import "./App.css";
import { transformTimelineToFlow } from "./adapters/graphTransform.js";
import type { FlowNodeData } from "./adapters/graphTransform.js";
import { extractWorkflowId } from "./adapters/workflowId.js";
import { applyDagreLayout } from "./utils/dagreLayout.js";

const TABS = ["Web", "Docs", "Slides", "Sheets", "Research", "Swarm"];

interface AppConfig {
  apiBaseUrl: string;
}

declare global {
  interface Window {
    __APP_CONFIG__?: AppConfig;
  }
}

const config: AppConfig = window.__APP_CONFIG__ || { apiBaseUrl: "http://127.0.0.1:18081" };

type ViewState = "idle" | "loading" | "success" | "error";

const toArtifactId = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return (
      toArtifactId(record.artifact_id) ??
      toArtifactId(record.artifactId) ??
      toArtifactId(record.id) ??
      null
    );
  }
  return null;
};

const extractArtifactIdsFromSteps = (steps: StepsRes["steps"]): number[] => {
  const ids = new Set<number>();
  for (const step of steps) {
    const artifactId = toArtifactId(step.output);
    if (artifactId !== null) {
      ids.add(artifactId);
    }
  }
  return [...ids];
};

const parseApiResponse = async (response: Response): Promise<unknown> => {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
};

const fetchKernelJson = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${config.apiBaseUrl}${path}`, init);
  const parsed = await parseApiResponse(response);

  if (!response.ok) {
    const detail =
      parsed && typeof parsed === "object" && "error" in parsed && typeof parsed.error === "string"
        ? parsed.error
        : typeof parsed === "string"
          ? parsed
          : response.statusText;
    throw new Error(`request failed ${response.status}: ${detail}`);
  }

  return parsed as T;
};

const App: FC = () => {
  const [activeTab, setActiveTab] = useState("Swarm");
  const [activeWorkflowId, setActiveWorkflowId] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<FlowNodeData | null>(null);
  const [artifacts, setArtifacts] = useState<ArtifactRes[]>([]);
  const [receipts, setReceipts] = useState<ReceiptsRes | null>(null);
  const [state, setState] = useState<ViewState>("idle");
  const [errorText, setErrorText] = useState<string | null>(null);

  const startWorkflow = async () => {
    try {
      setState("loading");
      setErrorText(null);
      const payload = await fetchKernelJson<unknown>("/wf/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ receipt_id: `ui-${Date.now()}`, delay_ms: 300 }),
      });

      const workflowId = extractWorkflowId(payload);
      if (!workflowId) {
        throw new Error("start workflow response missing workflow id");
      }
      setActiveWorkflowId(workflowId);
      setState("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed to start workflow";
      setErrorText(message);
      setState("error");
    }
  };

  const fetchTimeline = useCallback(async () => {
    if (!activeWorkflowId) return;
    try {
      const payload = await fetchKernelJson<TimelineRes>(`/wf/${activeWorkflowId}/timeline`);
      const { nodes: rawNodes, edges: rawEdges } = transformTimelineToFlow(payload);
      const positionedNodes = applyDagreLayout(rawNodes, rawEdges);

      setNodes(positionedNodes);
      setEdges(rawEdges);
      setState("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed to fetch timeline";
      setErrorText(message);
      setState("error");
    }
  }, [activeWorkflowId, setNodes, setEdges]);

  const fetchReceipts = useCallback(async () => {
    if (!activeWorkflowId) return;
    try {
      const payload = await fetchKernelJson<ReceiptsRes>(`/wf/${activeWorkflowId}/receipts`);
      setReceipts(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed to fetch receipts";
      setErrorText(message);
      setState("error");
    }
  }, [activeWorkflowId]);

  const fetchArtifacts = useCallback(async () => {
    if (!activeWorkflowId) return;
    try {
      const stepsPayload = await fetchKernelJson<StepsRes>(`/wf/${activeWorkflowId}/steps`);
      const artifactIds = extractArtifactIdsFromSteps(stepsPayload.steps);
      if (artifactIds.length === 0) {
        setArtifacts([]);
        return;
      }

      const loadedArtifacts = await Promise.all(
        artifactIds.map((artifactId) => fetchKernelJson<ArtifactRes>(`/artifact/${artifactId}`)),
      );
      setArtifacts(loadedArtifacts);
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed to fetch artifacts";
      setErrorText(message);
      setState("error");
    }
  }, [activeWorkflowId]);

  useEffect(() => {
    if (!activeWorkflowId) return;

    const poll = () => {
      void fetchTimeline();
      void fetchReceipts();
      void fetchArtifacts();
    };

    const interval = setInterval(poll, 1_000);
    poll();

    return () => clearInterval(interval);
  }, [activeWorkflowId, fetchTimeline, fetchReceipts, fetchArtifacts]);

  const onNodeClick: NodeMouseHandler = useCallback((_event, node: Node<FlowNodeData>) => {
    setSelectedNode(node.data);
  }, []);

  // ReactFlow 11 + React 19 requires a narrowed cast for JSX compatibility.
  const RF = ReactFlow as unknown as FC<ReactFlowProps>;
  const hasOutput = selectedNode !== null && "output" in selectedNode;
  const hasError = selectedNode !== null && "error" in selectedNode;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-title">Jejaktera DAG</div>
        <div className="tab-list">
          {TABS.map((tab) => (
            <button
              type="button"
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={activeTab === tab ? "tab-button active" : "tab-button"}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="header-actions">
          <span className="status-pill">
            {activeWorkflowId ? `wf: ${activeWorkflowId.slice(0, 8)}` : state}
          </span>
          <button type="button" onClick={startWorkflow} className="run-button">
            Run Ingest
          </button>
        </div>
      </header>

      <main className="pane-grid">
        <section className="timeline-pane">
          <RF
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </RF>
          {selectedNode && (
            <div className="inspector-card">
              <div className="inspector-header">
                <strong>Inspector</strong>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="close-button"
                >
                  x
                </button>
              </div>
              <div className="inspector-grid">
                <strong>Name:</strong> <span>{selectedNode.label}</span>
                <strong>Status:</strong> <span>{selectedNode.status}</span>
              </div>
              {hasOutput && (
                <div className="inspector-block">
                  <strong>Output:</strong>
                  <pre className="json-box">
                    {JSON.stringify(selectedNode.output ?? null, null, 2)}
                  </pre>
                </div>
              )}
              {hasError && (
                <div className="inspector-error">
                  <strong>Error:</strong> {JSON.stringify(selectedNode.error ?? null)}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="artifacts-pane">
          <h4 className="pane-title">Artifacts</h4>
          {artifacts.length === 0 ? (
            <p className="empty-text">No artifacts found.</p>
          ) : (
            <div className="artifact-list">
              {artifacts.map((artifact) => (
                <article key={artifact.artifact_id} className="artifact-item">
                  <div>
                    <strong>ID</strong>: {artifact.artifact_id}
                  </div>
                  <div>
                    <strong>Receipt</strong>: {artifact.receipt_id}
                  </div>
                  <div>
                    <strong>Hash</strong>: {artifact.receipts_blob_hash}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="receipts-pane">
          <h4 className="pane-title">Receipts</h4>
          {!receipts ? (
            <p className="empty-text">No receipts found.</p>
          ) : (
            <pre className="json-box">{JSON.stringify(receipts, null, 2)}</pre>
          )}
          {errorText && <p className="error-text">{errorText}</p>}
        </section>
      </main>
    </div>
  );
};

export default App;
